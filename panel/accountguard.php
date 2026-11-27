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
        $action = $_POST['actionType'] ?? 'kick';
        if (!in_array($action, ['kick','ban','log'], true)) $action = 'kick';
        $data = [
            'enabled' => isset($_POST['enabled']) ? 1 : 0,
            'minAgeDays' => max(0, min(3650, (int)($_POST['minAgeDays'] ?? 7))),
            'action' => $action,
            'logChannelId' => trim($_POST['logChannelId'] ?? ''),
        ];
        if ($data['logChannelId'] !== '' && !preg_match('/^\d{5,30}$/', $data['logChannelId'])) {
            $error = 'Log kanal ID yalnızca rakam içermelidir.';
        } else {
            saveAccountGuardConfig($guildId, $data);
            $success = 'Hesap koruma ayarları kaydedildi.';
        }
    } catch (Throwable $e) {
        $error = 'Kaydetme hatası: ' . $e->getMessage();
    }
}

$cfg = getAccountGuardConfig($guildId);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Hesap Koruma</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Hesap Koruma</h1>
                <p>Yeni açılmış veya şüpheli hesaplara karşı minimum hesap yaşı koruması</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill <?= !empty($cfg['enabled']) ? 'pill-success' : 'pill-danger' ?>">Sistem <?= !empty($cfg['enabled']) ? 'Açık' : 'Kapalı' ?></span>
                <a href="systems.php" class="btn btn-sm">← Sistemler</a>
            </div>
        </div>

        <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <div class="grid-2">
            <form method="post" class="card">
                <?= csrf_field() ?>
                <div class="card-header">Hesap Koruma Ayarları</div>
                <div class="card-body">
                    <div class="switch-row">
                        <div>
                            <div class="label">Hesap korumasını etkinleştir</div>
                            <div class="desc">Sunucuya katılan üyelerin Micup hesap yaşı kontrol edilir; eşik altındakilere aksiyon uygulanır.</div>
                        </div>
                        <label class="switch"><input type="checkbox" name="enabled" <?= !empty($cfg['enabled']) ? 'checked' : '' ?>><span class="slider"></span></label>
                    </div>

                    <div class="form-grid-2">
                        <div class="form-group">
                            <label>Minimum Hesap Yaşı (gün)</label>
                            <input type="number" name="minAgeDays" min="0" max="3650" value="<?= (int)($cfg['minAgeDays'] ?? 7) ?>">
                            <div class="field-hint">Bu değerden daha yeni hesaplar koruma tarafından işlenir. 0 = devre dışı benzeri (her hesap geçer).</div>
                        </div>
                        <div class="form-group">
                            <label>Eylem</label>
                            <select name="actionType">
                                <option value="kick" <?= ($cfg['action'] ?? 'kick') === 'kick' ? 'selected' : '' ?>>Sunucudan at (kick)</option>
                                <option value="ban" <?= ($cfg['action'] ?? '') === 'ban' ? 'selected' : '' ?>>Yasakla (ban)</option>
                                <option value="log" <?= ($cfg['action'] ?? '') === 'log' ? 'selected' : '' ?>>Sadece logla (log)</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-group">
                        <label>Log Kanalı ID (opsiyonel)</label>
                        <input type="text" name="logChannelId" value="<?= h($cfg['logChannelId'] ?? '') ?>" placeholder="Boş bırakılabilir">
                        <div class="field-hint">Tetiklenen koruma olayları ve uygulanan aksiyon bu kanala bildirilir.</div>
                    </div>

                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary">Kaydet</button>
                        <a href="systems.php" class="btn">Geri Dön</a>
                    </div>
                </div>
            </form>

            <div class="card">
                <div class="card-header">Bilgi ve Komutlar</div>
                <div class="card-body">
                    <div class="kv-list">
                        <div class="kv"><span class="k">Durum</span><span class="v"><?= !empty($cfg['enabled']) ? 'Aktif' : 'Pasif' ?></span></div>
                        <div class="kv"><span class="k">Minimum Yaş</span><span class="v"><?= (int)($cfg['minAgeDays'] ?? 7) ?> gün</span></div>
                        <div class="kv"><span class="k">Aksiyon</span><span class="v"><?= h($cfg['action'] ?? 'kick') ?></span></div>
                    </div>
                    <div class="divider"></div>
                    <ul class="info-list">
                        <li><span>Durum / aç-kapat</span><code>.hesap-koruma durum</code>, <code>.hesap-koruma aç|kapat</code></li>
                        <li><span>Minimum yaş</span><code>.hesap-koruma yaş &lt;gün&gt;</code></li>
                        <li><span>Eylem</span><code>.hesap-koruma eylem kick|ban|log</code></li>
                        <li><span>Log kanalı</span><code>.hesap-koruma log #kanal</code></li>
                        <li><span>Alias</span><code>.fake-hesap</code></li>
                    </ul>
                    <div class="notice warn" style="margin-top:14px;">
                        Botun kick/ban işlemlerini yapabilmesi için ilgili Micup izinlerine ve rol hiyerarşisine sahip olması gerekir.
                    </div>
                </div>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
