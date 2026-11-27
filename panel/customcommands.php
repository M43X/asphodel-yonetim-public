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
$settings = getSettings();
$prefix = $settings['prefix'] ?? '.';
$success = '';
$error = '';

function normalizeCommandName(string $name): string {
    $name = trim($name);
    $name = preg_replace('/^[.!\/]+/u', '', $name);
    $name = preg_replace('/\s+/u', '', $name);
    if (function_exists('mb_strtolower')) {
        $name = mb_strtolower($name, 'UTF-8');
    } else {
        $name = strtolower($name);
    }
    return $name;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_csrf();
    $action = $_POST['action'] ?? '';
    $now = gmdate('c');

    try {
        if ($action === 'save') {
            $id = trim($_POST['id'] ?? '');
            $name = normalizeCommandName($_POST['name'] ?? '');
            $response = trim($_POST['response'] ?? '');

            if ($name === '' || preg_match('/^[a-z0-9çğıöşü_-]{1,32}$/u', $name) !== 1) {
                $error = 'Komut adı 1-32 karakter olmalı; harf, rakam, tire, alt çizgi içerebilir (boşluk yok).';
            } elseif ($response === '') {
                $error = 'Yanıt metni boş olamaz.';
            } elseif (strlen($response) > 4000) {
                $error = 'Yanıt metni çok uzun (maksimum 4000 karakter).';
            } else {
                if ($id !== '') {
                    $existing = getCustomCommandById($guildId, $id);
                    if (!$existing) {
                        $error = 'Düzenlenecek komut bulunamadı.';
                    } else {
                        $conflict = getCustomCommandByName($guildId, $name);
                        if ($conflict && $conflict['id'] !== $id) {
                            $error = 'Bu isimde başka bir özel komut zaten var: .' . $name;
                        } else {
                            $stmt = $pdo->prepare("UPDATE CustomCommand SET name = ?, response = ? WHERE guildId = ? AND id = ?");
                            $stmt->execute([$name, $response, $guildId, $id]);
                            $success = 'Özel komut güncellendi: .' . $name;
                        }
                    }
                } else {
                    $conflict = getCustomCommandByName($guildId, $name);
                    if ($conflict) {
                        $stmt = $pdo->prepare("UPDATE CustomCommand SET response = ?, createdBy = ? WHERE guildId = ? AND name = ?");
                        $stmt->execute([$response, 'Panel', $guildId, $name]);
                        $success = 'Var olan komut güncellendi: .' . $name;
                    } else {
                        $stmt = $pdo->prepare("INSERT INTO CustomCommand (id, guildId, name, response, uses, createdBy, createdAt) VALUES (?,?,?,?,?,?,?)");
                        $stmt->execute([uuid4(), $guildId, $name, $response, 0, 'Panel', $now]);
                        $success = 'Özel komut eklendi: .' . $name;
                    }
                }
            }
        } elseif ($action === 'delete') {
            $id = trim($_POST['id'] ?? '');
            if ($id === '') {
                $error = 'Silinecek komut belirtilmedi.';
            } else {
                $deleted = deleteCustomCommand($guildId, $id);
                $success = $deleted ? 'Özel komut silindi.' : 'Komut bulunamadı veya zaten silinmiş.';
            }
        }
    } catch (Throwable $e) {
        $error = 'İşlem başarısız: ' . $e->getMessage();
    }
}

$editId = trim($_GET['edit'] ?? '');
$editing = $editId !== '' ? getCustomCommandById($guildId, $editId) : null;
if ($editId !== '' && !$editing) {
    $error = $error ?: 'Düzenlenecek komut bulunamadı.';
}

$q = trim($_GET['q'] ?? '');
$commands = getCustomCommands($guildId);
$totalCommands = count($commands);
$totalUses = 0;
$mostUsed = null;
foreach ($commands as $c) {
    $uses = (int)($c['uses'] ?? 0);
    $totalUses += $uses;
    if ($mostUsed === null || $uses > (int)$mostUsed['uses']) $mostUsed = $c;
}

$filtered = $commands;
if ($q !== '') {
    $needle = function_exists('mb_strtolower') ? mb_strtolower($q, 'UTF-8') : strtolower($q);
    $filtered = array_values(array_filter($commands, function ($c) use ($needle) {
        $hay = ($c['name'] ?? '') . ' ' . ($c['response'] ?? '') . ' ' . ($c['createdBy'] ?? '');
        $hay = function_exists('mb_strtolower') ? mb_strtolower($hay, 'UTF-8') : strtolower($hay);
        return strpos($hay, $needle) !== false;
    }));
}

$formId = $editing['id'] ?? '';
$formName = $editing['name'] ?? ($_POST['name'] ?? '');
$formResponse = $editing['response'] ?? ($_POST['response'] ?? '');
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Özel Komutlar</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Özel Komut Yönetimi</h1>
                <p>Sunucunuza özel prefix komutları oluşturun, düzenleyin ve kullanımını takip edin</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill">⚡ Prefix: <?= h($prefix) ?></span>
                <span class="pill">🧩 <?= number_format($totalCommands) ?> komut</span>
                <span class="pill">📈 <?= number_format($totalUses) ?> kullanım</span>
            </div>
        </div>

        <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <div class="stats-grid">
            <div class="stat-card accent-blue"><div class="stat-icon">🧩</div><div class="stat-info"><h3><?= number_format($totalCommands) ?></h3><p>Toplam Özel Komut</p></div></div>
            <div class="stat-card accent-green"><div class="stat-icon">📈</div><div class="stat-info"><h3><?= number_format($totalUses) ?></h3><p>Toplam Kullanım</p></div></div>
            <div class="stat-card accent-gold"><div class="stat-icon">🏆</div><div class="stat-info"><h3><?= $mostUsed ? h($prefix . $mostUsed['name']) : '-' ?></h3><p>En Çok Kullanılan<?= $mostUsed ? ' (' . number_format((int)$mostUsed['uses']) . ')' : '' ?></p></div></div>
            <div class="stat-card"><div class="stat-icon">🛠️</div><div class="stat-info"><h3><?= $editing ? 'Düzenleme' : 'Hazır' ?></h3><p><?= $editing ? 'Seçili komut düzenleniyor' : 'Yeni komut eklenebilir' ?></p></div></div>
        </div>

        <div class="eco-grid">
            <div class="card">
                <div class="card-header"><?= $editing ? 'Özel Komutu Düzenle' : 'Yeni Özel Komut Ekle' ?></div>
                <div class="card-body">
                    <form method="post">
                <?= csrf_field() ?>
                        <input type="hidden" name="action" value="save">
                        <input type="hidden" name="id" value="<?= h($formId) ?>">
                        <div class="form-group">
                            <label>Komut Adı</label>
                            <div style="display:flex;gap:8px;align-items:center;">
                                <span class="pill" style="white-space:nowrap;"><?= h($prefix) ?></span>
                                <input type="text" name="name" value="<?= h($formName) ?>" placeholder="merhaba" maxlength="32" required>
                            </div>
                            <p class="muted" style="margin-top:8px;font-size:13px;">Boşluk kullanmayın. Başındaki <code>.</code> / <code>!</code> otomatik temizlenir ve ad küçük harfe çevrilir.</p>
                        </div>
                        <div class="form-group">
                            <label>Yanıt Metni</label>
                            <textarea name="response" rows="7" maxlength="4000" required placeholder="Merhaba {user}, {guild} sunucusuna hoş geldin!"><?= h($formResponse) ?></textarea>
                            <p class="muted" style="margin-top:8px;font-size:13px;">Komut kullanıldığında bot bu metni gönderir. Maksimum 4000 karakter.</p>
                        </div>
                        <div class="form-actions" style="display:flex;gap:10px;flex-wrap:wrap;">
                            <button type="submit" class="btn btn-primary"><?= $editing ? 'Değişiklikleri Kaydet' : 'Komutu Kaydet / Güncelle' ?></button>
                            <?php if ($editing): ?>
                                <a href="customcommands.php" class="btn">İptal</a>
                            <?php endif; ?>
                        </div>
                        <?php if (!$editing): ?>
                            <p class="muted" style="margin-top:10px;font-size:13px;">Aynı isimde komut varsa yanıtı güncellenir (kullanım sayısı korunur).</p>
                        <?php endif; ?>
                    </form>
                </div>
            </div>

            <div class="card">
                <div class="card-header">Yer Tutucular ve İpuçları</div>
                <div class="card-body">
                    <ul class="info-list">
                        <li><span><code>{user}</code></span><span>Kullanıcıyı etiketler</span></li>
                        <li><span><code>{username}</code></span><span>Kullanıcı adını yazar</span></li>
                        <li><span><code>{guild}</code></span><span>Sunucu adını yazar</span></li>
                        <li><span><code>{prefix}</code></span><span>Sunucunun prefix'ini yazar</span></li>
                    </ul>
                    <div style="margin-top:16px;">
                        <p class="muted" style="font-size:13px;margin-bottom:8px;"><strong>Örnek yanıt:</strong></p>
                        <pre style="white-space:pre-wrap;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;padding:12px;color:var(--text);font-size:13px;">Merhaba {user}! {guild} sunucusuna hoş geldin.
Yardım için {prefix}help yazabilirsin.</pre>
                    </div>
                    <div style="margin-top:16px;display:grid;gap:8px;">
                        <p class="muted" style="font-size:13px;">• Yerleşik (bot) komutları aynı isimle özel komut olarak eklense bile yerleşik komut önceliklidir.</p>
                        <p class="muted" style="font-size:13px;">• Panel ve bot aynı veritabanını kullandığı için eklediğiniz komutlar Micup'da hemen <code><?= h($prefix) ?>komut-adı</code> şeklinde çalışır.</p>
                        <p class="muted" style="font-size:13px;">• Bot üzerinden de yönetim: <code>.custom-command liste|ekle|sil</code></p>
                    </div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <span>Kayıtlı Özel Komutlar (<?= number_format(count($filtered)) ?><?= $q !== '' ? ' / ' . number_format($totalCommands) : '' ?>)</span>
                <form method="get" class="inline-filter" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <input type="text" name="q" value="<?= h($q) ?>" placeholder="Ad, yanıt veya oluşturan ara..." style="min-width:240px;padding:9px 12px;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;color:var(--text);">
                    <button type="submit" class="btn btn-sm btn-primary">Ara</button>
                    <?php if ($q !== ''): ?><a href="customcommands.php" class="btn btn-sm">Temizle</a><?php endif; ?>
                </form>
            </div>
            <div class="card-body">
                <table class="table">
                    <thead>
                        <tr>
                            <th>Komut</th>
                            <th>Yanıt</th>
                            <th>Kullanım</th>
                            <th>Oluşturan</th>
                            <th>Oluşturulma</th>
                            <th>İşlem</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (empty($filtered)): ?>
                            <tr><td colspan="6" class="muted"><?= $q !== '' ? 'Aramanızla eşleşen özel komut bulunamadı.' : 'Henüz özel komut yok. Yukarıdaki formdan ilk komutunuzu ekleyebilirsiniz.' ?></td></tr>
                        <?php else: ?>
                            <?php foreach ($filtered as $cmd): ?>
                                <?php
                                    $resp = (string)($cmd['response'] ?? '');
                                    $short = function_exists('mb_strlen') && function_exists('mb_substr')
                                        ? (mb_strlen($resp, 'UTF-8') > 140 ? mb_substr($resp, 0, 140, 'UTF-8') . '…' : $resp)
                                        : (strlen($resp) > 140 ? substr($resp, 0, 140) . '…' : $resp);
                                ?>
                                <tr>
                                    <td><code><?= h($prefix . $cmd['name']) ?></code></td>
                                    <td style="max-width:420px;">
                                        <div style="white-space:pre-wrap;word-break:break-word;font-size:13.5px;"><?= h($short) ?></div>
                                        <?php if ($short !== $resp): ?>
                                            <details style="margin-top:6px;">
                                                <summary style="cursor:pointer;color:var(--primary-hover);font-size:12.5px;">Tam yanıtı göster</summary>
                                                <div style="margin-top:8px;white-space:pre-wrap;word-break:break-word;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;padding:10px;font-size:13px;"><?= h($resp) ?></div>
                                            </details>
                                        <?php endif; ?>
                                    </td>
                                    <td><strong><?= number_format((int)($cmd['uses'] ?? 0)) ?></strong></td>
                                    <td><?= h($cmd['createdBy'] ?? '-') ?></td>
                                    <td class="muted"><?= h($cmd['createdAt'] ?? '-') ?></td>
                                    <td class="actions-cell">
                                        <a href="customcommands.php?edit=<?= urlencode($cmd['id']) ?>" class="btn btn-sm">Düzenle</a>
                                        <form method="post" style="display:inline" onsubmit="return confirm('Bu özel komutu silmek istediğinize emin misiniz? (<?= h($prefix . $cmd['name']) ?>
                <?= csrf_field() ?>)');">
                                            <input type="hidden" name="action" value="delete">
                                            <input type="hidden" name="id" value="<?= h($cmd['id']) ?>">
                                            <button type="submit" class="btn btn-sm btn-danger">Sil</button>
                                        </form>
                                    </td>
                                </tr>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
