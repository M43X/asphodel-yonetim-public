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
        $enabled = isset($_POST['enabled']) ? 1 : 0;
        $data = [
            'enabled' => $enabled,
            'channelId' => trim($_POST['channelId'] ?? ''),
            'staffRoleId' => trim($_POST['staffRoleId'] ?? ''),
            'maleRoleId' => trim($_POST['maleRoleId'] ?? ''),
            'femaleRoleId' => trim($_POST['femaleRoleId'] ?? ''),
            'userRoleId' => trim($_POST['userRoleId'] ?? ''),
            'unregisteredRoleId' => trim($_POST['unregisteredRoleId'] ?? ''),
            'unregisteredName' => trim($_POST['unregisteredName'] ?? ''),
            'logChannelId' => trim($_POST['logChannelId'] ?? ''),
            'welcomeMessage' => trim($_POST['welcomeMessage'] ?? ''),
            'tag' => trim($_POST['tag'] ?? ''),
        ];

        if ($enabled) {
            $missing = [];
            if ($data['channelId'] === '') $missing[] = 'Kayıt kanalı';
            if ($data['staffRoleId'] === '') $missing[] = 'Yetkili rolü';
            if ($data['maleRoleId'] === '') $missing[] = 'Erkek rolü';
            if ($data['femaleRoleId'] === '') $missing[] = 'Kız rolü';
            if ($data['unregisteredRoleId'] === '') $missing[] = 'Kayıtsız rolü';
            if ($missing) {
                $error = 'Sistem aktifken şu alanlar zorunludur: ' . implode(', ', $missing) . '.';
            }
        }

        if ($error === '') {
            // ID formatı basit doğrulama (boş veya rakam)
            foreach (['channelId','staffRoleId','maleRoleId','femaleRoleId','userRoleId','unregisteredRoleId','logChannelId'] as $k) {
                if ($data[$k] !== '' && !preg_match('/^\d{5,30}$/', $data[$k])) {
                    $error = 'ID alanları yalnızca rakam içermelidir (' . $k . ').';
                    break;
                }
            }
        }

        if ($error === '') {
            if (mb_strlen($data['welcomeMessage']) > 1000) $data['welcomeMessage'] = mb_substr($data['welcomeMessage'], 0, 1000);
            if (mb_strlen($data['tag']) > 20) $data['tag'] = mb_substr($data['tag'], 0, 20);
            if (mb_strlen($data['unregisteredName']) > 60) $data['unregisteredName'] = mb_substr($data['unregisteredName'], 0, 60);
            saveRegisterConfig($guildId, $data);
            $success = 'Kayıt sistemi ayarları kaydedildi.';
        }
    } catch (Throwable $e) {
        $error = 'Kaydetme hatası: ' . $e->getMessage();
    }
}

$cfg = getRegisterConfig($guildId);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Kayıt Sistemi</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Kayıt Sistemi</h1>
                <p>Butonlu kız/erkek kayıt akışını ve kayıt rollerini (erkek/kız + user) yapılandırın</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill <?= !empty($cfg['enabled']) ? 'pill-success' : 'pill-danger' ?>">Sistem <?= !empty($cfg['enabled']) ? 'Açık' : 'Kapalı' ?></span>
                <a href="systems.php" class="btn btn-sm">← Sistemler</a>
            </div>
        </div>

        <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <form method="post" class="card">
                <?= csrf_field() ?>
            <div class="card-header">Kayıt Sistemi Yapılandırması</div>
            <div class="card-body">
                <div class="switch-row">
                    <div>
                        <div class="label">Kayıt sistemini etkinleştir</div>
                        <div class="desc">Açıldığında yeni üyeler kayıt kanalına alınır, butonlarla (Kız/Erkek) kayıt edilir ve kayıtsız rolü verilir.</div>
                    </div>
                    <label class="switch">
                        <input type="checkbox" name="enabled" <?= !empty($cfg['enabled']) ? 'checked' : '' ?>>
                        <span class="slider"></span>
                    </label>
                </div>

                <div class="notice info" style="margin-bottom:18px;">
                    <strong>Not:</strong> Kayıt sistemi aktifken karşılama/oto-rol/oto-tag akışı (Welcome) kayıt süreciyle çakışmaması için kayıt sistemi tarafından yönetilir. Kayıt mesajı ve butonları kayıt kanalına gönderilir.
                </div>

                <div class="form-section-title">Kanal ve Roller</div>
                <div class="form-grid-2">
                    <div class="form-group">
                        <label>Kayıt Kanalı ID</label>
                        <input type="text" name="channelId" value="<?= h($cfg['channelId'] ?? '') ?>" placeholder="Örn: 123456789012345678">
                        <div class="field-hint">Yeni üyelerin karşılandığı ve kayıt butonlarının gönderileceği kanal.</div>
                    </div>
                    <div class="form-group">
                        <label>Kayıt Yetkilisi Rol ID</label>
                        <input type="text" name="staffRoleId" value="<?= h($cfg['staffRoleId'] ?? '') ?>" placeholder="Örn: 123456789012345678">
                        <div class="field-hint">Kayıt butonlarını kullanabilecek yetkili rolü (yöneticiler de kullanabilir).</div>
                    </div>
                    <div class="form-group">
                        <label>Erkek Rol ID</label>
                        <input type="text" name="maleRoleId" value="<?= h($cfg['maleRoleId'] ?? '') ?>" placeholder="Örn: 123456789012345678">
                    </div>
                    <div class="form-group">
                        <label>Kız Rol ID</label>
                        <input type="text" name="femaleRoleId" value="<?= h($cfg['femaleRoleId'] ?? '') ?>" placeholder="Örn: 123456789012345678">
                    </div>
                    <div class="form-group">
                        <label>User Rol ID (opsiyonel)</label>
                        <input type="text" name="userRoleId" value="<?= h($cfg['userRoleId'] ?? '') ?>" placeholder="Boş bırakılabilir">
                        <div class="field-hint">Kayıt tamamlanınca erkek/kız rolüyle birlikte bu rol de verilir.</div>
                    </div>
                    <div class="form-group">
                        <label>Kayıtsız Rol ID</label>
                        <input type="text" name="unregisteredRoleId" value="<?= h($cfg['unregisteredRoleId'] ?? '') ?>" placeholder="Örn: 123456789012345678">
                        <div class="field-hint">Sunucuya katılan üyeye otomatik verilir, kayıt tamamlanınca kaldırılır.</div>
                    </div>
                    <div class="form-group">
                        <label>Kayıt Log Kanalı ID (opsiyonel)</label>
                        <input type="text" name="logChannelId" value="<?= h($cfg['logChannelId'] ?? '') ?>" placeholder="Boş bırakılabilir">
                    </div>
                </div>

                <div class="divider"></div>
                <div class="form-section-title">İsim ve Mesaj</div>
                <div class="form-grid-2">
                    <div class="form-group">
                        <label>Kayıtsız İsim Şablonu (opsiyonel)</label>
                        <input type="text" name="unregisteredName" value="<?= h($cfg['unregisteredName'] ?? '') ?>" maxlength="60" placeholder="Varsayılan: İsim | Yaş">
                        <div class="field-hint">Yeni gelen üyelere ve <code>.kayıtsız</code> ile kayıtsız yapılan üyelere verilir. Değişkenler: <code>{user}</code>, <code>{username}</code>, <code>{guild}</code>, <code>{count}</code></div>
                    </div>
                    <div class="form-group">
                        <label>Sunucu Tagı (opsiyonel)</label>
                        <input type="text" name="tag" value="<?= h($cfg['tag'] ?? '') ?>" maxlength="20" placeholder="Örn: ASPHODEL |">
                        <div class="field-hint">Kayıtta takma adın başına eklenir (örn: <code>TAG İsim | Yaş</code>).</div>
                    </div>
                </div>
                <div class="card-subtle" style="margin-top:12px;">
                    Katılan üyenin takma adı yukarıdaki şablona göre ayarlanır (boşsa <code>İsim | Yaş</code>). Yetkili butona basınca modal ile isim / opsiyonel yaş alınır ve cinsiyete göre rol verilir.
                </div>

                <div class="form-group">
                    <label>Kayıt Karşılama Mesajı (opsiyonel)</label>
                    <textarea name="welcomeMessage" rows="5" maxlength="1000" placeholder="Boş bırakılırsa varsayılan mesaj kullanılır."><?= h($cfg['welcomeMessage'] ?? '') ?></textarea>
                    <div class="field-hint">Değişkenler: <code>{user}</code>, <code>{username}</code>, <code>{guild}</code>, <code>{count}</code></div>
                </div>

                <div class="form-actions">
                    <button type="submit" class="btn btn-primary">Ayarları Kaydet</button>
                    <a href="systems.php" class="btn">Geri Dön</a>
                </div>
            </div>
        </form>

        <div class="card">
            <div class="card-header">Micup Komutları (Alternatif)</div>
            <div class="card-body">
                <ul class="info-list">
                    <li><span>Durumu görüntüle</span><code>.kayıt-sistemi durum</code></li>
                    <li><span>Kayıt kanalını ayarla</span><code>.kayıt-sistemi kanal #kayıt</code></li>
                    <li><span>Yetkili/rolleri ayarla</span><code>.kayıt-sistemi yetkili|erkek|kız|user|kayıtsız @rol</code></li>
                    <li><span>Kayıtsız isim şablonu</span><code>.kayıt-sistemi isim &lt;şablon|varsayılan&gt;</code></li>
                    <li><span>Sistemi aç/kapat</span><code>.kayıt-sistemi aç</code> / <code>.kayıt-sistemi kapat</code></li>
                    <li><span>Butonlu paneli gönder</span><code>.kayıt [@üye]</code> (üye yoksa komutu yazan)</li>
                    <li><span>Üyeyi kayıtsız yap</span><code>.kayıtsız @üye</code> (tüm roller alınır, kayıtsız rolü verilir)</li>
                    <li><span>Kurulum yardımı</span><code>.kayıt-sistemi yardım</code></li>
                </ul>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
