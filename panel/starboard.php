<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
require_once __DIR__ . '/includes/security.php';
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/auth.php';
if (!isLoggedIn()) { header('Location: index.php'); exit; }

$guildId = getCurrentGuildId();
$success = ''; $error = '';

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_csrf();
    try {
        saveStarboardConfig($guildId, [
            'enabled' => isset($_POST['enabled']) ? 1 : 0,
            'channelId' => trim($_POST['channelId'] ?? ''),
            'threshold' => (int)($_POST['threshold'] ?? 3),
            'emoji' => trim($_POST['emoji'] ?? '⭐') ?: '⭐',
            'selfStar' => isset($_POST['selfStar']) ? 1 : 0,
        ]);
        $success = 'Starboard ayarları kaydedildi.';
    } catch (Throwable $e) { $error = 'Kaydedilemedi: ' . $e->getMessage(); }
}

$cfg = getStarboardConfig($guildId);
$entries = getStarboardEntries($guildId, 30);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Starboard</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>
<div class="container">
    <div class="page-header eco-header">
        <div>
            <h1>Yıldız Panosu (Starboard)</h1>
            <p>Belirli sayıda tepki alan mesajları özel bir kanalda öne çıkarın</p>
        </div>
        <div class="eco-header-badges">
            <span class="pill <?= !empty($cfg['enabled']) ? 'pill-success' : 'pill-danger' ?>"><?= !empty($cfg['enabled']) ? 'Açık' : 'Kapalı' ?></span>
            <span class="pill">Eşik: <?= (int)($cfg['threshold'] ?? 3) ?></span>
        </div>
    </div>

    <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

    <div class="grid-2">
        <div class="card">
            <div class="card-header">Ayarlar</div>
            <div class="card-body">
                <form method="post">
                <?= csrf_field() ?>
                    <div class="form-group"><label class="checkbox-label"><input type="checkbox" name="enabled" <?= !empty($cfg['enabled']) ? 'checked' : '' ?>> Starboard sistemini etkinleştir</label></div>
                    <div class="form-group"><label>Starboard Kanal ID</label><input type="text" name="channelId" value="<?= h($cfg['channelId'] ?? '') ?>" placeholder="Öne çıkarılan mesajların gönderileceği kanal ID"></div>
                    <div class="form-row">
                        <div class="form-group"><label>Tepki Eşiği</label><input type="number" name="threshold" min="1" max="50" value="<?= (int)($cfg['threshold'] ?? 3) ?>"></div>
                        <div class="form-group"><label>Emoji</label><input type="text" name="emoji" value="<?= h($cfg['emoji'] ?? '⭐') ?>" placeholder="⭐"></div>
                    </div>
                    <div class="form-group"><label class="checkbox-label"><input type="checkbox" name="selfStar" <?= !empty($cfg['selfStar']) ? 'checked' : '' ?>> Kendi mesajına verilen tepkiyi say</label></div>
                    <p class="muted" style="font-size:13px;margin-bottom:12px;">Mesajlar eşik değerine ulaştığında starboard kanalına gönderilir, tepki sayısı güncellenir; eşik altına düşerse kaldırılır.</p>
                    <div class="form-actions"><button class="btn btn-primary" type="submit">Kaydet</button></div>
                </form>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Öne Çıkan Mesajlar</div>
            <div class="card-body">
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Kaynak Mesaj</th><th>Kaynak Kanal</th><th>SB Mesaj</th><th>Yıldız</th><th>Güncelleme</th></tr></thead>
                        <tbody>
                        <?php if (empty($entries)): ?>
                            <tr><td colspan="5" class="muted">Henüz starboard kaydı yok.</td></tr>
                        <?php else: foreach ($entries as $e): ?>
                            <tr>
                                <td><code><?= h($e['sourceMessageId']) ?></code></td>
                                <td><code><?= h($e['sourceChannelId']) ?></code></td>
                                <td><code><?= h($e['starboardMessageId'] ?? '-') ?></code></td>
                                <td><span class="badge badge-warning"><?= (int)($e['starCount'] ?? 0) ?></span></td>
                                <td class="muted"><?= h($e['updatedAt'] ?? $e['createdAt'] ?? '') ?></td>
                            </tr>
                        <?php endforeach; endif; ?>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
