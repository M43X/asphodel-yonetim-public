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

$message = '';
$error = '';
$guildId = getCurrentGuildId();

$columns = [
    'urlGuardEnabled', 'channelGuardEnabled', 'roleGuardEnabled', 'botGuardEnabled',
    'webhookGuardEnabled', 'emojiGuardEnabled', 'antiSpamEnabled', 'antiRaidEnabled'
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();

    if (($_POST['form'] ?? '') === 'bot_whitelist') {
        $raw = str_replace(["\r\n", "\r"], "\n", (string)($_POST['botIds'] ?? ''));
        $ids = [];
        foreach (explode("\n", $raw) as $line) {
            $line = trim($line);
            if ($line !== '' && preg_match('/^\d{15,20}$/', $line)) $ids[] = $line;
        }
        $ids = array_values(array_unique(array_slice($ids, 0, 100)));
        try {
            $pdo->prepare("INSERT INTO GuardConfig (id, guildId, botMessageWhitelist) VALUES (?, ?, ?)
                ON CONFLICT(guildId) DO UPDATE SET botMessageWhitelist=excluded.botMessageWhitelist")
                ->execute([uniqid('guard_'), $guildId, json_encode($ids)]);
            $message = 'Chat bot muafiyet listesi güncellendi.';
        } catch (Exception $e) {
            $error = 'Güncelleme hatası: ' . $e->getMessage();
        }
    } else {
        $setting = (string)($_POST['setting'] ?? '');
        $value = (int)($_POST['value'] ?? 0) ? 1 : 0;

        if (!in_array($setting, $columns, true)) {
            $error = 'Geçersiz ayar.';
        } else {
            try {
                $pdo->prepare("INSERT INTO GuardConfig (id, guildId, $setting) VALUES (?, ?, ?)
                    ON CONFLICT(guildId) DO UPDATE SET $setting=excluded.$setting")
                    ->execute([uniqid('guard_'), $guildId, $value]);
                $message = 'Guard ayarı güncellendi.';
            } catch (Exception $e) {
                $error = 'Güncelleme hatası: ' . $e->getMessage();
            }
        }
    }
}

$guard = getGuardSettings();
$exemptBotIds = [];
if (!empty($guard['botMessageWhitelist'])) {
    $decoded = json_decode((string)$guard['botMessageWhitelist'], true);
    if (is_array($decoded)) {
        foreach ($decoded as $id) {
            if (is_string($id) && preg_match('/^\d{15,20}$/', $id)) $exemptBotIds[] = $id;
        }
    }
}
$items = [
    ['urlGuardEnabled', 'URL Guard', '🔗', 'Davet linki ve zararlı URL paylaşımlarını kontrol eder.'],
    ['channelGuardEnabled', 'Kanal Guard', '📺', 'İzinsiz kanal oluşturma/silme/değişikliklerini izler.'],
    ['roleGuardEnabled', 'Rol Guard', '👑', 'İzinsiz rol oluşturma/silme/düzenleme işlemlerini izler.'],
    ['botGuardEnabled', 'Bot Guard', '🤖', 'İzinsiz bot ekleme girişimlerine karşı koruma sağlar.'],
    ['webhookGuardEnabled', 'Webhook Guard', '🪝', 'İzinsiz webhook oluşturma/düzenleme işlemlerini izler.'],
    ['emojiGuardEnabled', 'Emoji Guard', '😀', 'İzinsiz emoji/sticker değişikliklerini izler.'],
    ['antiSpamEnabled', 'Anti Spam', '📨', 'Spam ve flood davranışlarını tespit edip sınırlar.'],
    ['antiRaidEnabled', 'Anti Raid', '⚔️', 'Toplu katılım/raid saldırılarına karşı koruma sağlar.'],
];

$activeCount = 0;
foreach ($items as [$k]) if (!empty($guard[$k])) $activeCount++;
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Guard</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Guard & Sunucu Koruması</h1>
                <p>Sunucu güvenlik modüllerini açıp kapatın</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill <?= $activeCount > 0 ? 'pill-success' : 'pill-danger' ?>"><?= $activeCount ?>/8 modül aktif</span>
                <a href="accountguard.php" class="btn btn-sm">Hesap Koruma</a>
                <a href="systems.php" class="btn btn-sm">Sistem Merkezi</a>
            </div>
        </div>

        <?php if ($message): ?><div class="alert alert-success"><?= h($message) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <div class="card">
            <div class="card-header">Koruma Modülleri</div>
            <div class="card-body">
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Modül</th><th>Açıklama</th><th>Durum</th><th>İşlem</th></tr></thead>
                        <tbody>
                            <?php foreach ($items as [$key, $label, $icon, $desc]): ?>
                                <?php $active = (int)($guard[$key] ?? 0) === 1; ?>
                                <tr>
                                    <td><strong><?= $icon ?> <?= h($label) ?></strong></td>
                                    <td class="muted" style="font-size:13.5px;"><?= h($desc) ?></td>
                                    <td><span class="pill <?= $active ? 'pill-success' : 'pill-danger' ?>"><?= $active ? 'Açık' : 'Kapalı' ?></span></td>
                                    <td>
                                        <form method="POST" style="display:inline">
                <?= csrf_field() ?>
                                            <input type="hidden" name="setting" value="<?= h($key) ?>">
                                            <input type="hidden" name="value" value="<?= $active ? 0 : 1 ?>">
                                            <button type="submit" class="btn btn-sm <?= $active ? 'btn-danger' : 'btn-primary' ?>"><?= $active ? 'Kapat' : 'Aç' ?></button>
                                        </form>
                                    </td>
                                </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                </div>
                <div class="notice" style="margin-top:14px;">
                    Ceza türü ve bazı guard davranışlarını Micup üzerinden <code>.guard durum</code> ve <code>.guard ceza ban|kick|mute</code> komutlarıyla yönetebilirsiniz. Yeni hesap koruması için ayrı bir sistem bulunmaktadır: <a href="accountguard.php">Hesap Koruma</a>.
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Chat Bot Muafiyeti</div>
            <div class="card-body">
                <p class="muted" style="font-size:13.5px;margin-bottom:14px;">
                    Bot Guard açıkken buraya eklenen botların mesajları <strong>silinmez</strong> ve uyarı gönderilmez. ID'leri satır satır girin.
                </p>
                <form method="POST">
                    <?= csrf_field() ?>
                    <input type="hidden" name="form" value="bot_whitelist">
                    <div class="form-group">
                        <label>Muaf Bot ID'leri</label>
                        <textarea name="botIds" rows="6" placeholder="123456789012345678&#10;987654321098765432"><?= h(implode("\n", $exemptBotIds)) ?></textarea>
                        <div class="field-hint">Geçersiz ID'ler otomatik atlanır. En fazla 100 ID.</div>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary">Muaf Listesini Kaydet</button>
                    </div>
                </form>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
