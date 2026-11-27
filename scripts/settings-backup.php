<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
declare(strict_types=1);

/**
 * Guild bazlı ayarları sunucu ID'siyle yedekler, değişiklikleri loglar
 * ve bot yeniden başladığında eksik ayarları geri yükler.
 *
 * Kullanım: php scripts/settings-backup.php [check|restore]
 */

$root = dirname(__DIR__);
$dbPath = $root . '/prisma/database/ASPHODEL.db';
$dir = $root . '/settings';
$backupPath = $dir . '/backup.json';
$logPath = $dir . '/settings-log.jsonl';
$mode = $argv[1] ?? 'check';

$pdo = new PDO('sqlite:' . $dbPath);
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

/** Olay/log verisi olan tablolar yedeklenmez; sadece ayarlar yedeklenir. */
$excludedTables = [
    'AfkLog', 'Case', 'CommandLog', 'EconomyLog', 'GuildLog', 'InviteJoin',
    'InviteCache', 'LastSeen', 'Member', 'MessageLog', 'MemberLog', 'RoleLog',
    'ChannelLog', 'VoiceLog', 'Warning', 'UserLevel', 'UserStats', 'Referral',
    'Economy', 'Inventory', 'ShopItem', 'Giveaway', 'Poll', 'Suggestion',
    'Snipe', 'Ticket', 'PrivateRoom', 'Reminder', 'StarboardEntry'
];

function columns(PDO $pdo, string $table): array
{
    $names = [];
    foreach ($pdo->query('PRAGMA table_info("' . $table . '")') as $row) {
        $names[] = $row['name'];
    }
    return $names;
}

function configTables(PDO $pdo, array $excluded): array
{
    $tables = [];
    foreach ($pdo->query("SELECT name FROM sqlite_master WHERE type='table'") as $row) {
        $name = (string)$row['name'];
        if (in_array($name, $excluded, true)) continue;
        if (!in_array('guildId', columns($pdo, $name), true)) continue;
        $tables[] = $name;
    }
    sort($tables);
    return $tables;
}

function gather(PDO $pdo, array $tables): array
{
    $result = [];
    $guilds = $pdo->query('SELECT guildId FROM Guild ORDER BY guildId')->fetchAll(PDO::FETCH_COLUMN);
    foreach ($guilds as $guildId) {
        $guildId = (string)$guildId;
        $entry = [];
        foreach ($tables as $table) {
            $stmt = $pdo->prepare('SELECT * FROM "' . $table . '" WHERE guildId = ? ORDER BY id');
            $stmt->execute([$guildId]);
            $rows = $stmt->fetchAll();
            if ($rows) $entry[$table] = $rows;
        }
        $result[$guildId] = $entry;
    }
    return $result;
}

function readBackup(string $path): array
{
    if (!file_exists($path)) return [];
    $data = json_decode((string)file_get_contents($path), true);
    return is_array($data) ? $data : [];
}

function writeJson(string $path, array $data): void
{
    file_put_contents(
        $path,
        json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        LOCK_EX
    );
}

function appendLog(string $path, array $entry): void
{
    // 5 MB üzerinde eski logu döndür; 7/24 çalışırken disk dolmasın.
    if (file_exists($path) && filesize($path) > 5 * 1024 * 1024) {
        @rename($path, $path . '.1');
    }
    file_put_contents($path, json_encode($entry, JSON_UNESCAPED_UNICODE) . PHP_EOL, FILE_APPEND | LOCK_EX);
}

function rowKey(array $row): string
{
    return isset($row['id']) ? (string)$row['id'] : md5(json_encode($row));
}

function insertRow(PDO $pdo, string $table, array $row, bool $force = false): int
{
    $available = columns($pdo, $table);
    $use = array_values(array_intersect($available, array_keys($row)));
    if (!$use) return 0;
    $cols = [];
    foreach ($use as $c) $cols[] = '"' . $c . '"';
    $marks = array_fill(0, count($use), '?');
    $sql = 'INSERT OR IGNORE INTO "' . $table . '" (' . implode(',', $cols) . ') VALUES (' . implode(',', $marks) . ')';
    if ($force && in_array('id', $use, true)) {
        $updates = [];
        foreach ($use as $c) {
            if ($c === 'id') continue;
            $updates[] = '"' . $c . '" = excluded."' . $c . '"';
        }
        if ($updates) {
            $sql = 'INSERT INTO "' . $table . '" (' . implode(',', $cols) . ') VALUES (' . implode(',', $marks) . ') ON CONFLICT("id") DO UPDATE SET ' . implode(',', $updates);
        }
    }
    $stmt = $pdo->prepare($sql);
    $values = [];
    foreach ($use as $c) $values[] = $row[$c];
    $stmt->execute($values);
    return $stmt->rowCount();
}

if (!is_dir($dir)) mkdir($dir, 0777, true);
$tables = configTables($pdo, $excludedTables);

if ($mode === 'init') {
    $current = gather($pdo, $tables);
    writeJson($backupPath, ['version' => 1, 'generatedAt' => date('c'), 'guilds' => $current]);
    appendLog($logPath, ['time' => date('c'), 'action' => 'baseline', 'guilds' => array_keys($current)]);
    echo "Ilk yedek olusturuldu: " . count($current) . " sunucu.\n";
    exit(0);
}

if ($mode === 'restore' || $mode === 'force') {
    $force = $mode === 'force';
    $backup = readBackup($backupPath);
    if (!$backup) {
        echo "Yedek dosyasi yok, geri yukleme atlandi.\n";
        exit(0);
    }
    $restored = 0;
    $pdo->beginTransaction();
    foreach (($backup['guilds'] ?? []) as $guildId => $guildData) {
        if (isset($guildData['Guild'][0])) $restored += insertRow($pdo, 'Guild', $guildData['Guild'][0], $force);
        foreach ($guildData as $table => $rows) {
            if ($table === 'Guild' || !in_array($table, $tables, true)) continue;
            foreach ($rows as $row) $restored += insertRow($pdo, $table, $row, $force);
        }
    }
    $pdo->commit();
    appendLog($logPath, [
        'time' => date('c'),
        'action' => $force ? 'force_restore' : 'restore',
        'source' => basename($backupPath),
        'restoredRows' => $restored
    ]);
    echo ($force ? "Tam geri yukleme" : "Geri yukleme") . " tamam: $restored satir islendi.\n";
    exit(0);
}

$current = gather($pdo, $tables);
$backup = readBackup($backupPath);
$previous = $backup['guilds'] ?? [];
$changes = [];

foreach ($current as $guildId => $guildData) {
    $oldGuild = $previous[$guildId] ?? [];
    foreach ($guildData as $table => $rows) {
        $oldRows = [];
        foreach (($oldGuild[$table] ?? []) as $r) $oldRows[rowKey($r)] = $r;
        $newRows = [];
        foreach ($rows as $r) $newRows[rowKey($r)] = $r;

        foreach ($newRows as $key => $row) {
            if (!isset($oldRows[$key])) {
                $changes[] = ['guildId' => $guildId, 'table' => $table, 'action' => 'added', 'id' => $key, 'values' => $row];
                continue;
            }
            $diff = [];
            foreach ($row as $k => $v) {
                if (!array_key_exists($k, $oldRows[$key]) || $oldRows[$key][$k] !== $v) {
                    $diff[$k] = ['old' => $oldRows[$key][$k] ?? null, 'new' => $v];
                }
            }
            if ($diff) $changes[] = ['guildId' => $guildId, 'table' => $table, 'action' => 'changed', 'id' => $key, 'fields' => $diff];
        }
        foreach ($oldRows as $key => $row) {
            if (!isset($newRows[$key])) {
                $changes[] = ['guildId' => $guildId, 'table' => $table, 'action' => 'removed', 'id' => $key, 'values' => $row];
            }
        }
    }
    foreach ($oldGuild as $table => $rows) {
        if (!isset($guildData[$table])) {
            $changes[] = ['guildId' => $guildId, 'table' => $table, 'action' => 'table_removed'];
        }
    }
}
foreach ($previous as $guildId => $guildData) {
    if (!isset($current[$guildId])) $changes[] = ['guildId' => $guildId, 'table' => 'Guild', 'action' => 'guild_removed'];
}

if ($changes) {
    appendLog($logPath, ['time' => date('c'), 'action' => 'settings_changed', 'count' => count($changes), 'changes' => $changes]);
    writeJson($backupPath, ['version' => 1, 'generatedAt' => date('c'), 'guilds' => $current]);
    echo count($changes) . " ayar degisikligi loglandi.\n";
} else {
    echo "Ayar degisikligi yok.\n";
}
