<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
require_once __DIR__ . '/includes/security.php';
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/auth.php';

if (!isLoggedIn()) {
    header('Location: index.php');
    exit;
}

$guildId = getCurrentGuildId();
$types = [
    'command' => 'Komut Logları',
    'case'    => 'Moderasyon Vakaları',
    'warning' => 'Uyarılar',
    'message' => 'Mesaj Logları',
    'member'  => 'Üye Logları',
    'role'    => 'Rol Logları',
    'channel' => 'Kanal Logları',
    'guild'   => 'Sunucu Logları',
    'voice'   => 'Ses Logları',
];
$type = $_GET['type'] ?? 'command';
if (!isset($types[$type])) $type = 'command';

$page = max(1, (int)($_GET['page'] ?? 1));
$perPage = 25;
$offset = ($page - 1) * $perPage;

$total = countAuditLogs($guildId, $type);
$rows = getAuditLogs($guildId, $type, $perPage, $offset);
$totalPages = max(1, (int)ceil($total / $perPage));

function shortText($v, $len = 120) {
    $s = (string)($v ?? '');
    if (function_exists('mb_strlen') && function_exists('mb_substr')) {
        return mb_strlen($s, 'UTF-8') > $len ? mb_substr($s, 0, $len, 'UTF-8') . '…' : $s;
    }
    return strlen($s) > $len ? substr($s, 0, $len) . '…' : $s;
}
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Loglar</title>
    <link rel="stylesheet" href="assets/css/style.css">
    <style>
        .log-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
        .log-tabs a{padding:8px 12px;border:1px solid var(--border);border-radius:999px;text-decoration:none;color:var(--text);background:var(--bg-soft);font-size:13px}
        .log-tabs a.active{background:var(--accent,#5865F2);color:#fff;border-color:transparent}
        .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px}
    </style>
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Log & Denetim Kayıtları</h1>
                <p>Komut, moderasyon, mesaj, üye, rol, kanal ve sunucu kayıtlarını görüntüleyin</p>
            </div>
            <div class="eco-header-badges">
                <a href="settings.php#log-kanallari" class="btn btn-sm">Log Kanallarını Ayarla</a>
                <span class="pill">📁 <?= h($types[$type]) ?></span>
                <span class="pill">🧾 <?= number_format($total) ?> kayıt</span>
            </div>
        </div>

        <div class="log-tabs">
            <?php foreach ($types as $key => $label): ?>
                <a href="?type=<?= h($key) ?>" class="<?= $key === $type ? 'active' : '' ?>"><?= h($label) ?></a>
            <?php endforeach; ?>
        </div>

        <div class="card">
            <div class="card-header"><?= h($types[$type]) ?> (<?= number_format($total) ?>)</div>
            <div class="card-body">
                <div class="table-wrap">
                    <table class="table">
                        <thead>
                        <?php if ($type === 'command'): ?>
                            <tr><th>Komut</th><th>Kullanıcı</th><th>Argümanlar</th><th>Durum</th><th>Tarih</th></tr>
                        <?php elseif ($type === 'case'): ?>
                            <tr><th>No</th><th>Tür</th><th>Hedef</th><th>Yetkili</th><th>Sebep</th><th>Durum</th><th>Tarih</th></tr>
                        <?php elseif ($type === 'warning'): ?>
                            <tr><th>Hedef</th><th>Yetkili</th><th>Sebep</th><th>Aktif</th><th>Tarih</th></tr>
                        <?php elseif ($type === 'message'): ?>
                            <tr><th>Tür</th><th>Kullanıcı</th><th>Kanal</th><th>İçerik / Değişim</th><th>Tarih</th></tr>
                        <?php elseif ($type === 'member'): ?>
                            <tr><th>İşlem</th><th>Üye</th><th>Yetkili</th><th>Detay</th><th>Tarih</th></tr>
                        <?php elseif ($type === 'role'): ?>
                            <tr><th>İşlem</th><th>Rol</th><th>Hedef</th><th>Yetkili</th><th>Değişiklik</th><th>Tarih</th></tr>
                        <?php elseif ($type === 'channel'): ?>
                            <tr><th>İşlem</th><th>Kanal</th><th>Yetkili</th><th>Değişiklik</th><th>Tarih</th></tr>
                        <?php elseif ($type === 'guild'): ?>
                            <tr><th>İşlem</th><th>Yetkili</th><th>Eski</th><th>Yeni</th><th>Detay</th><th>Tarih</th></tr>
                        <?php elseif ($type === 'voice'): ?>
                            <tr><th>Kullanıcı</th><th>Kanal</th><th>Katılma</th><th>Ayrılma</th><th>Süre (sn)</th></tr>
                        <?php endif; ?>
                        </thead>
                        <tbody>
                        <?php if (empty($rows)): ?>
                            <tr><td colspan="8" class="muted">Bu kategoride kayıt bulunamadı.</td></tr>
                        <?php else: ?>
                            <?php foreach ($rows as $r): ?>
                                <?php if ($type === 'command'): ?>
                                    <tr>
                                        <td><code>.<?= h($r['commandName'] ?? '') ?></code></td>
                                        <td><?= h($r['userName'] ?? '') ?></td>
                                        <td class="mono"><?= h(shortText($r['args'] ?? '-')) ?></td>
                                        <td><span class="badge badge-<?= !empty($r['success']) ? 'success' : 'danger' ?>"><?= !empty($r['success']) ? 'Başarılı' : 'Hata' ?></span></td>
                                        <td class="muted"><?= h($r['executedAt'] ?? '') ?></td>
                                    </tr>
                                <?php elseif ($type === 'case'): ?>
                                    <tr>
                                        <td>#<?= h($r['caseNumber'] ?? '') ?></td>
                                        <td><span class="badge badge-info"><?= h($r['type'] ?? '') ?></span></td>
                                        <td><?= h($r['targetName'] ?? $r['targetId'] ?? '') ?></td>
                                        <td><?= h($r['moderatorName'] ?? '') ?></td>
                                        <td><?= h(shortText($r['reason'] ?? '-')) ?></td>
                                        <td><?= !empty($r['active']) ? '<span class="badge badge-warning">Aktif</span>' : '<span class="badge">Pasif</span>' ?></td>
                                        <td class="muted"><?= h($r['createdAt'] ?? '') ?></td>
                                    </tr>
                                <?php elseif ($type === 'warning'): ?>
                                    <tr>
                                        <td><?= h($r['targetName'] ?? $r['targetId'] ?? '') ?></td>
                                        <td><?= h($r['moderatorName'] ?? '') ?></td>
                                        <td><?= h(shortText($r['reason'] ?? '-')) ?></td>
                                        <td><?= !empty($r['active']) ? '<span class="badge badge-warning">Aktif</span>' : '<span class="badge">Pasif</span>' ?></td>
                                        <td class="muted"><?= h($r['createdAt'] ?? '') ?></td>
                                    </tr>
                                <?php elseif ($type === 'message'): ?>
                                    <tr>
                                        <td><span class="badge badge-info"><?= h($r['type'] ?? '') ?></span></td>
                                        <td><?= h($r['userName'] ?? '') ?></td>
                                        <td class="mono"><?= h($r['channelId'] ?? '') ?></td>
                                        <td><?= h(shortText(($r['content'] ?? '') ?: ($r['oldContent'] ?? '-'))) ?></td>
                                        <td class="muted"><?= h($r['createdAt'] ?? '') ?></td>
                                    </tr>
                                <?php elseif ($type === 'member'): ?>
                                    <tr>
                                        <td><span class="badge badge-info"><?= h($r['action'] ?? '') ?></span></td>
                                        <td><?= h(($r['userName'] ?? '') . ' (' . ($r['userId'] ?? '') . ')') ?></td>
                                        <td><?= h($r['moderator'] ?? $r['moderatorId'] ?? '-') ?></td>
                                        <td><?= h(shortText($r['reason'] ?? '-')) ?></td>
                                        <td class="muted"><?= h($r['createdAt'] ?? '') ?></td>
                                    </tr>
                                <?php elseif ($type === 'role'): ?>
                                    <tr>
                                        <td><span class="badge badge-info"><?= h($r['action'] ?? '') ?></span></td>
                                        <td><?= h(($r['roleName'] ?? '') . ' (' . ($r['roleId'] ?? '') . ')') ?></td>
                                        <td><?= h($r['userName'] ?? $r['userId'] ?? '-') ?></td>
                                        <td><?= h($r['moderator'] ?? $r['moderatorId'] ?? '-') ?></td>
                                        <td class="mono"><?= h(shortText($r['changes'] ?? '-')) ?></td>
                                        <td class="muted"><?= h($r['createdAt'] ?? '') ?></td>
                                    </tr>
                                <?php elseif ($type === 'channel'): ?>
                                    <tr>
                                        <td><span class="badge badge-info"><?= h($r['action'] ?? '') ?></span></td>
                                        <td><?= h(($r['channelName'] ?? '') . ' (' . ($r['channelId'] ?? '') . ')') ?></td>
                                        <td><?= h($r['moderator'] ?? $r['moderatorId'] ?? '-') ?></td>
                                        <td class="mono"><?= h(shortText($r['changes'] ?? '-')) ?></td>
                                        <td class="muted"><?= h($r['createdAt'] ?? '') ?></td>
                                    </tr>
                                <?php elseif ($type === 'guild'): ?>
                                    <tr>
                                        <td><span class="badge badge-info"><?= h($r['action'] ?? '') ?></span></td>
                                        <td><?= h($r['moderator'] ?? $r['moderatorId'] ?? '-') ?></td>
                                        <td><?= h(shortText($r['oldValue'] ?? '-')) ?></td>
                                        <td><?= h(shortText($r['newValue'] ?? '-')) ?></td>
                                        <td class="mono"><?= h(shortText($r['changes'] ?? '-')) ?></td>
                                        <td class="muted"><?= h($r['createdAt'] ?? '') ?></td>
                                    </tr>
                                <?php elseif ($type === 'voice'): ?>
                                    <tr>
                                        <td><?= h(($r['userName'] ?? '') . ' (' . ($r['userId'] ?? '') . ')') ?></td>
                                        <td><?= h(($r['channelName'] ?? '') . ' (' . ($r['channelId'] ?? '') . ')') ?></td>
                                        <td class="muted"><?= h($r['joinedAt'] ?? '') ?></td>
                                        <td class="muted"><?= h($r['leftAt'] ?? '-') ?></td>
                                        <td><?= h($r['duration'] ?? 0) ?></td>
                                    </tr>
                                <?php endif; ?>
                            <?php endforeach; ?>
                        <?php endif; ?>
                        </tbody>
                    </table>
                </div>

                <div class="pagination" style="margin-top:14px;display:flex;gap:6px;flex-wrap:wrap;">
                    <?php $maxPages = min($totalPages, 50); for ($i = 1; $i <= $maxPages; $i++): ?>
                        <a href="?type=<?= h($type) ?>&page=<?= $i ?>" class="btn btn-sm <?= $i == $page ? 'btn-primary' : 'btn-secondary' ?>"><?= $i ?></a>
                    <?php endfor; ?>
                    <?php if ($totalPages > 50): ?><span class="muted" style="align-self:center;">… (<?= $totalPages ?> sayfa)</span><?php endif; ?>
                </div>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
