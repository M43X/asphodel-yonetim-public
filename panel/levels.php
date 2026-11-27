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
$success = '';
$error = '';

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_csrf();
    try {
        $data = [
            'enabled' => isset($_POST['enabled']) ? 1 : 0,
            'announce' => isset($_POST['announce']) ? 1 : 0,
            'logChannelId' => trim($_POST['logChannelId'] ?? ''),
        ];
        if ($data['logChannelId'] !== '' && !preg_match('/^\d{5,30}$/', $data['logChannelId'])) {
            $error = 'Log kanal ID yalnızca rakam içermelidir.';
        } else {
            saveLevelConfig($guildId, $data);
            $success = 'Seviye sistemi ayarları kaydedildi.';
        }
    } catch (Throwable $e) {
        $error = 'Kaydetme hatası: ' . $e->getMessage();
    }
}

$cfg = getLevelConfig($guildId);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Seviye Sistemi</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Seviye Sistemi</h1>
                <p>XP kazanımı, seviye atlama duyuruları ve level log ayarlarını yönetin</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill <?= !empty($cfg['enabled']) ? 'pill-success' : 'pill-danger' ?>">XP Sistemi <?= !empty($cfg['enabled']) ? 'Açık' : 'Kapalı' ?></span>
                <a href="systems.php" class="btn btn-sm">← Sistemler</a>
            </div>
        </div>

        <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <div class="grid-2">
            <form method="post" class="card">
                <?= csrf_field() ?>
                <div class="card-header">Seviye Ayarları</div>
                <div class="card-body">
                    <div class="switch-row">
                        <div>
                            <div class="label">XP/Seviye sistemini etkinleştir</div>
                            <div class="desc">Mesajlardan XP kazanımı ve seviye ilerlemesini açar/kapatır.</div>
                        </div>
                        <label class="switch"><input type="checkbox" name="enabled" <?= !empty($cfg['enabled']) ? 'checked' : '' ?>><span class="slider"></span></label>
                    </div>
                    <div class="switch-row">
                        <div>
                            <div class="label">Seviye atlama duyurusu</div>
                            <div class="desc">Kullanıcı seviye atladığında kanalda duyuru mesajı gönderilir.</div>
                        </div>
                        <label class="switch"><input type="checkbox" name="announce" <?= !empty($cfg['announce']) ? 'checked' : '' ?>><span class="slider"></span></label>
                    </div>

                    <div class="form-group">
                        <label>Level Log Kanalı ID (opsiyonel)</label>
                        <input type="text" name="logChannelId" value="<?= h($cfg['logChannelId'] ?? '') ?>" placeholder="Boş bırakılabilir">
                        <div class="field-hint">Seviye atlama/level olaylarının gönderileceği kanal (ayarlıysa).</div>
                    </div>

                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary">Kaydet</button>
                        <a href="systems.php" class="btn">Geri Dön</a>
                    </div>
                </div>
            </form>

            <div class="card">
                <div class="card-header">Micup Komutları</div>
                <div class="card-body">
                    <ul class="info-list">
                        <li><span>Durum / Aç / Kapat</span><code>.level-sistemi durum</code>, <code>.level-sistemi aç|kapat</code></li>
                        <li><span>Log kanalı</span><code>.level-sistemi log #kanal</code> / <code>.level-sistemi log kapat</code></li>
                        <li><span>Duyuru</span><code>.level-sistemi duyuru aç|kapat</code></li>
                        <li><span>XP ekle/sil</span><code>.leveladd @üye 500</code>, <code>.xp-sil @üye 200</code></li>
                        <li><span>Seviye ekle/sil</span><code>.level-ekle @üye 2</code>, <code>.level-sil @üye 1</code></li>
                        <li><span>Seviye sıfırla</span><code>.levelreset @üye</code></li>
                        <li><span>Kullanıcı komutları</span><code>.rank</code>, <code>.leaderboard</code></li>
                    </ul>
                    <div class="notice info" style="margin-top:14px;">
                        XP kazancı ve seviye hesaplaması bot tarafından yönetilir; panel üzerinden açma/kapama, duyuru ve log kanalı ayarları yapılır.
                    </div>
                </div>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
