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
        $cfg = getVerificationConfig($guildId);
        saveVerificationConfig($guildId, [
            'enabled' => isset($_POST['enabled']) ? 1 : 0,
            'channelId' => trim($_POST['channelId'] ?? ''),
            'messageId' => trim($_POST['messageId'] ?? ($cfg['messageId'] ?? '')),
            'roleId' => trim($_POST['roleId'] ?? ''),
            'title' => trim($_POST['title'] ?? 'Doğrulama'),
            'description' => trim($_POST['description'] ?? ''),
            'buttonLabel' => trim($_POST['buttonLabel'] ?? 'Doğrula'),
            'logChannelId' => trim($_POST['logChannelId'] ?? ''),
        ]);
        $success = 'Doğrulama ayarları kaydedildi. Panel mesajını göndermek/güncellemek için Micup\'da `.doğrulama panel` komutunu kullanın.';
    } catch (Throwable $e) { $error = 'Kaydedilemedi: ' . $e->getMessage(); }
}

$cfg = getVerificationConfig($guildId);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Doğrulama</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>
<div class="container">
    <div class="page-header eco-header">
        <div>
            <h1>Doğrulama Sistemi</h1>
            <p>Butona basarak rol verme (üye doğrulama) panelini yapılandırın</p>
        </div>
        <div class="eco-header-badges">
            <span class="pill <?= !empty($cfg['enabled']) ? 'pill-success' : 'pill-danger' ?>"><?= !empty($cfg['enabled']) ? 'Açık' : 'Kapalı' ?></span>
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
                    <div class="form-group"><label class="checkbox-label"><input type="checkbox" name="enabled" <?= !empty($cfg['enabled']) ? 'checked' : '' ?>> Doğrulama sistemini etkinleştir</label></div>
                    <div class="form-row">
                        <div class="form-group"><label>Kanal ID</label><input type="text" name="channelId" value="<?= h($cfg['channelId'] ?? '') ?>" placeholder="Panelin gönderileceği kanal ID"></div>
                        <div class="form-group"><label>Doğrulama Rol ID</label><input type="text" name="roleId" value="<?= h($cfg['roleId'] ?? '') ?>" placeholder="Verilecek rol ID"></div>
                    </div>
                    <div class="form-group"><label>Başlık</label><input type="text" name="title" value="<?= h($cfg['title'] ?? 'Doğrulama') ?>" maxlength="200"></div>
                    <div class="form-group"><label>Açıklama</label><textarea name="description" rows="4" maxlength="1500"><?= h($cfg['description'] ?? '') ?></textarea></div>
                    <div class="form-row">
                        <div class="form-group"><label>Buton Etiketi</label><input type="text" name="buttonLabel" value="<?= h($cfg['buttonLabel'] ?? 'Doğrula') ?>" maxlength="80"></div>
                        <div class="form-group"><label>Log Kanal ID (isteğe bağlı)</label><input type="text" name="logChannelId" value="<?= h($cfg['logChannelId'] ?? '') ?>" placeholder="Doğrulama log kanalı ID"></div>
                    </div>
                    <div class="form-group"><label>Panel Mesaj ID (varsa)</label><input type="text" name="messageId" value="<?= h($cfg['messageId'] ?? '') ?>" placeholder="Bot tarafından doldurulur"></div>
                    <div class="notice" style="margin-bottom:12px;">Bu sayfa yapılandırmayı kaydeder. Doğrulama panelini (butonlu mesaj) kanala göndermek veya yenilemek için Micup üzerinde <code>.doğrulama panel</code> komutunu çalıştırın. Bot buton etkileşimlerini otomatik işler.</div>
                    <div class="form-actions"><button class="btn btn-primary" type="submit">Kaydet</button></div>
                </form>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Durum ve Notlar</div>
            <div class="card-body">
                <table class="table">
                    <tbody>
                        <tr><th>Durum</th><td><?= !empty($cfg['enabled']) ? '<span class="badge badge-success">Açık</span>' : '<span class="badge badge-danger">Kapalı</span>' ?></td></tr>
                        <tr><th>Kanal</th><td><?= !empty($cfg['channelId']) ? '<code>'.h($cfg['channelId']).'</code>' : '<span class="muted">Ayarlı değil</span>' ?></td></tr>
                        <tr><th>Rol</th><td><?= !empty($cfg['roleId']) ? '<code>'.h($cfg['roleId']).'</code>' : '<span class="muted">Ayarlı değil</span>' ?></td></tr>
                        <tr><th>Panel Mesajı</th><td><?= !empty($cfg['messageId']) ? '<code>'.h($cfg['messageId']).'</code>' : '<span class="muted">Henüz gönderilmedi</span>' ?></td></tr>
                        <tr><th>Log Kanalı</th><td><?= !empty($cfg['logChannelId']) ? '<code>'.h($cfg['logChannelId']).'</code>' : '<span class="muted">Yok</span>' ?></td></tr>
                    </tbody>
                </table>
                <ul class="muted" style="line-height:1.7;padding-left:18px;margin-top:14px;">
                    <li>Botun rolü, doğrulama rolünden daha yukarıda olmalıdır.</li>
                    <li>Panel mesajı silinirse <code>.doğrulama panel</code> ile yeniden oluşturun.</li>
                    <li>Kullanıcı zaten role sahipse buton ona "zaten doğrulanmışsın" yanıtı verir.</li>
                </ul>
            </div>
        </div>
    </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
