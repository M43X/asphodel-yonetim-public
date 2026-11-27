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
            'channelId' => trim($_POST['channelId'] ?? ''),
            'leaveChannelId' => trim($_POST['leaveChannelId'] ?? ''),
            'tagChannelId' => trim($_POST['tagChannelId'] ?? ''),
            'welcomeMessage' => trim($_POST['welcomeMessage'] ?? 'Hoş geldin {user}! 🎉'),
            'leaveMessage' => trim($_POST['leaveMessage'] ?? '{user} ayrıldı. 👋'),
            'autoTag' => trim($_POST['autoTag'] ?? ''),
            'autoRoleId' => trim($_POST['autoRoleId'] ?? ''),
        ];
        foreach (['channelId','leaveChannelId','tagChannelId','autoRoleId'] as $k) {
            if ($data[$k] !== '' && !preg_match('/^\d{5,30}$/', $data[$k])) {
                $error = 'ID alanları yalnızca rakam içermelidir.';
                break;
            }
        }
        if ($error === '') {
            if ($data['welcomeMessage'] === '') $data['welcomeMessage'] = 'Hoş geldin {user}! 🎉';
            if ($data['leaveMessage'] === '') $data['leaveMessage'] = '{user} ayrıldı. 👋';
            if (mb_strlen($data['welcomeMessage']) > 1000) $data['welcomeMessage'] = mb_substr($data['welcomeMessage'], 0, 1000);
            if (mb_strlen($data['leaveMessage']) > 1000) $data['leaveMessage'] = mb_substr($data['leaveMessage'], 0, 1000);
            if (mb_strlen($data['autoTag']) > 20) $data['autoTag'] = mb_substr($data['autoTag'], 0, 20);
            saveWelcomeConfigFull($guildId, $data);
            $success = 'Karşılama ve ayrılma ayarları kaydedildi.';
        }
    } catch (Throwable $e) {
        $error = 'Kaydetme hatası: ' . $e->getMessage();
    }
}

$cfg = getWelcomeConfigFull($guildId);
$register = getRegisterConfig($guildId);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Karşılama & Ayrılma</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Karşılama & Ayrılma Sistemi</h1>
                <p>Giriş/çıkış mesajları, etiket kanalı, otomatik tag ve otomatik rol ayarları</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill <?= !empty($cfg['enabled']) ? 'pill-success' : 'pill-danger' ?>">Karşılama <?= !empty($cfg['enabled']) ? 'Açık' : 'Kapalı' ?></span>
                <a href="systems.php" class="btn btn-sm">← Sistemler</a>
            </div>
        </div>

        <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <?php if (!empty($register['enabled'])): ?>
            <div class="notice warn" style="margin-bottom:16px;">
                <strong>Kayıt sistemi aktif:</strong> Yeni üyeler için karşılama mesajı ve oto-rol/oto-tag akışı kayıt sistemi tarafından yönetilir. Bu sayfadaki ayarlar kayıt sistemi kapalıyken veya ayrılma/etiket kanalı gibi tamamlayıcı özellikler için kullanılır.
            </div>
        <?php endif; ?>

        <form method="post">
                <?= csrf_field() ?>
            <div class="grid-2">
                <div class="card">
                    <div class="card-header">Genel ve Kanallar</div>
                    <div class="card-body">
                        <div class="switch-row">
                            <div>
                                <div class="label">Karşılama mesajlarını etkinleştir</div>
                                <div class="desc">Üye katıldığında karşılama kanalına hoş geldin mesajı gönderir (kayıt sistemi kapalıysa).</div>
                            </div>
                            <label class="switch">
                                <input type="checkbox" name="enabled" <?= !empty($cfg['enabled']) ? 'checked' : '' ?>>
                                <span class="slider"></span>
                            </label>
                        </div>

                        <div class="form-group">
                            <label>Karşılama Kanalı ID</label>
                            <input type="text" name="channelId" value="<?= h($cfg['channelId'] ?? '') ?>" placeholder="Örn: 123456789012345678">
                            <div class="field-hint">Hoş geldin mesajlarının gönderileceği kanal.</div>
                        </div>
                        <div class="form-group">
                            <label>Ayrılma Kanalı ID (opsiyonel)</label>
                            <input type="text" name="leaveChannelId" value="<?= h($cfg['leaveChannelId'] ?? '') ?>" placeholder="Boşsa karşılama kanalı kullanılır">
                            <div class="field-hint">Ayrılan üye mesajları için ayrı kanal belirleyebilirsiniz.</div>
                        </div>
                        <div class="form-group">
                            <label>Etiket Kanalı ID (opsiyonel)</label>
                            <input type="text" name="tagChannelId" value="<?= h($cfg['tagChannelId'] ?? '') ?>" placeholder="Boş bırakılabilir">
                            <div class="field-hint">Üye katıldığında bu kanalda kısa süreli etiket mesajı gönderilebilir.</div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">Otomatik Tag ve Rol</div>
                    <div class="card-body">
                        <div class="form-group">
                            <label>Otomatik İsim Tagı (oto-tag)</label>
                            <input type="text" name="autoTag" value="<?= h($cfg['autoTag'] ?? '') ?>" maxlength="20" placeholder="Örn: | ASPHODEL (boş = kapalı)">
                            <div class="field-hint">Yeni üyenin takma adına eklenir. Kayıt sistemi aktif değilken uygulanır.</div>
                        </div>
                        <div class="form-group">
                            <label>Otomatik Rol ID (oto-rol)</label>
                            <input type="text" name="autoRoleId" value="<?= h($cfg['autoRoleId'] ?? '') ?>" placeholder="Örn: 123456789012345678 (boş = kapalı)">
                            <div class="field-hint">Yeni üyeye katılır katılmaz verilecek rol. Kayıt sistemi aktif değilken uygulanır.</div>
                        </div>
                        <div class="notice" style="margin-top:8px;">
                            <strong>Yer tutucular:</strong> <code>{user}</code> etiket, <code>{username}</code> kullanıcı adı, <code>{guild}</code> sunucu adı, <code>{count}</code> üye sayısı.
                        </div>
                    </div>
                </div>

                <div class="card span-2">
                    <div class="card-header">Mesaj Şablonları</div>
                    <div class="card-body">
                        <div class="form-grid-2">
                            <div class="form-group">
                                <label>Hoş Geldin Mesajı</label>
                                <textarea name="welcomeMessage" rows="5" maxlength="1000"><?= h($cfg['welcomeMessage'] ?? 'Hoş geldin {user}! 🎉') ?></textarea>
                            </div>
                            <div class="form-group">
                                <label>Ayrılma Mesajı</label>
                                <textarea name="leaveMessage" rows="5" maxlength="1000"><?= h($cfg['leaveMessage'] ?? '{user} ayrıldı. 👋') ?></textarea>
                            </div>
                        </div>
                        <div class="form-actions">
                            <button type="submit" class="btn btn-primary">Ayarları Kaydet</button>
                            <a href="systems.php" class="btn">Geri Dön</a>
                        </div>
                    </div>
                </div>
            </div>
        </form>

        <div class="card">
            <div class="card-header">Micup Komutları</div>
            <div class="card-body">
                <ul class="info-list">
                    <li><span>Karşılama kanalı</span><code>.karşılama-ayar #kanal</code> / <code>.karşılama-ayar kapat</code></li>
                    <li><span>Ayrılma kanalı</span><code>.ayrılma-kanal #kanal</code></li>
                    <li><span>Etiket kanalı</span><code>.etiket-kanal #kanal</code></li>
                    <li><span>Mesajlar</span><code>.karşılama-mesaj &lt;metin&gt;</code>, <code>.ayrılma-mesaj &lt;metin&gt;</code></li>
                    <li><span>Oto-tag / Oto-rol</span><code>.oto-tag &lt;tag|kapat&gt;</code>, <code>.oto-rol @rol|kapat</code></li>
                    <li><span>Özet durum</span><code>.karşılama-durum</code></li>
                </ul>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
