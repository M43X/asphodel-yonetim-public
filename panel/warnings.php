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
        $action = $_POST['actionType'] ?? 'mute';
        if (!in_array($action, ['mute','kick','ban','none'], true)) $action = 'mute';
        $data = [
            'enabled' => isset($_POST['enabled']) ? 1 : 0,
            'limit' => max(1, min(50, (int)($_POST['limit'] ?? 3))),
            'action' => $action,
            'muteMinutes' => max(1, min(40320, (int)($_POST['muteMinutes'] ?? 60))),
            'logChannelId' => trim($_POST['logChannelId'] ?? ''),
        ];
        if ($data['logChannelId'] !== '' && !preg_match('/^\d{5,30}$/', $data['logChannelId'])) {
            $error = 'Log kanal ID yalnızca rakam içermelidir.';
        } else {
            saveWarnConfig($guildId, $data);
            $success = 'Uyarı sistemi ayarları kaydedildi.';
        }
    } catch (Throwable $e) {
        $error = 'Kaydetme hatası: ' . $e->getMessage();
    }
}

$cfg = getWarnConfig($guildId);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Uyarı Sistemi</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Uyarı Sistemi</h1>
                <p>Uyarı limiti aşıldığında uygulanacak otomatik aksiyonları yapılandırın</p>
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
                <div class="card-header">Uyarı Ayarları</div>
                <div class="card-body">
                    <div class="switch-row">
                        <div>
                            <div class="label">Otomatik uyarı aksiyonunu etkinleştir</div>
                            <div class="desc">Kullanıcının aktif uyarı sayısı limite ulaştığında seçilen işlem uygulanır.</div>
                        </div>
                        <label class="switch"><input type="checkbox" name="enabled" <?= !empty($cfg['enabled']) ? 'checked' : '' ?>><span class="slider"></span></label>
                    </div>

                    <div class="form-grid-2">
                        <div class="form-group">
                            <label>Uyarı Limiti</label>
                            <input type="number" name="limit" min="1" max="50" value="<?= (int)($cfg['limit'] ?? 3) ?>">
                            <div class="field-hint">Bu sayıya ulaşıldığında otomatik aksiyon tetiklenir.</div>
                        </div>
                        <div class="form-group">
                            <label>Limit Aşımında Eylem</label>
                            <select name="actionType">
                                <option value="mute" <?= ($cfg['action'] ?? 'mute') === 'mute' ? 'selected' : '' ?>>Sustur (mute/timeout)</option>
                                <option value="kick" <?= ($cfg['action'] ?? '') === 'kick' ? 'selected' : '' ?>>Sunucudan at (kick)</option>
                                <option value="ban" <?= ($cfg['action'] ?? '') === 'ban' ? 'selected' : '' ?>>Yasakla (ban)</option>
                                <option value="none" <?= ($cfg['action'] ?? '') === 'none' ? 'selected' : '' ?>>Sadece uyarı ver (none)</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-grid-2">
                        <div class="form-group">
                            <label>Susturma Süresi (dakika)</label>
                            <input type="number" name="muteMinutes" min="1" max="40320" value="<?= (int)($cfg['muteMinutes'] ?? 60) ?>">
                            <div class="field-hint">Eylem "Sustur" seçildiğinde uygulanır (varsayılan 60 dk).</div>
                        </div>
                        <div class="form-group">
                            <label>Uyarı Log Kanalı ID (opsiyonel)</label>
                            <input type="text" name="logChannelId" value="<?= h($cfg['logChannelId'] ?? '') ?>" placeholder="Boş bırakılabilir">
                            <div class="field-hint">Uyarı ve otomatik aksiyon kayıtları bu kanala gönderilebilir.</div>
                        </div>
                    </div>

                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary">Kaydet</button>
                        <a href="systems.php" class="btn">Geri Dön</a>
                    </div>
                </div>
            </form>

            <div class="card">
                <div class="card-header">Nasıl Çalışır?</div>
                <div class="card-body">
                    <div class="kv-list">
                        <div class="kv"><span class="k">Mevcut Durum</span><span class="v"><?= !empty($cfg['enabled']) ? 'Aktif' : 'Pasif' ?></span></div>
                        <div class="kv"><span class="k">Limit</span><span class="v"><?= (int)($cfg['limit'] ?? 3) ?> uyarı</span></div>
                        <div class="kv"><span class="k">Eylem</span><span class="v"><?= h($cfg['action'] ?? 'mute') ?></span></div>
                        <div class="kv"><span class="k">Susturma Süresi</span><span class="v"><?= (int)($cfg['muteMinutes'] ?? 60) ?> dakika</span></div>
                    </div>

                    <div class="divider"></div>
                    <ul class="info-list">
                        <li><span>Uyarı ver</span><code>.warn @kullanıcı [sebep]</code></li>
                        <li><span>Ayarları komutla yönet</span><code>.warn-ayar durum|aç|kapat|limit|eylem|süre|log</code></li>
                        <li><span>Türkçe alias</span><code>.uyarı</code>, <code>.uyarı-ayar</code></li>
                    </ul>
                    <div class="notice info" style="margin-top:14px;">
                        Uyarılar veritabanına kaydedilir. Limit aşıldığında seçilen aksiyon bot tarafından uygulanır (gerekli Micup izinleri mevcut olmalıdır).
                    </div>
                </div>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
