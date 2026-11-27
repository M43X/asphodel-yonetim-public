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

// Micup log türleri (bot tarafındaki LOG_TYPES ile aynı anahtarlar)
$logTypes = [
    'security'   => ['🔐', 'Güvenlik', 'güvenlik-discord'],
    'level'      => ['📈', 'Seviye', 'seviye-log'],
    'joinleave'  => ['👋', 'Giriş / Çıkış', 'giriş-çıkış-log'],
    'message'    => ['✉️', 'Mesaj', 'mesaj-log'],
    'name'       => ['🏷️', 'İsim Değişikliği', 'isim-log'],
    'ban'        => ['🔨', 'Ban', 'ban-log'],
    'kick'       => ['👢', 'Kick', 'kick-log'],
    'jail'       => ['⛓️', 'Jail', 'jail-log'],
    'ticket'     => ['🎫', 'Talep', 'talep-log'],
    'punish'     => ['⚠️', 'Ceza', 'ceza-log'],
    'mod'        => ['🛡️', 'Moderasyon', 'mod-log'],
    'protection' => ['🚧', 'Koruma', 'koruma-log'],
    'invite'     => ['📨', 'Davet', 'davet-log'],
    'voice'      => ['🔊', 'Ses', 'ses-log'],
    'emoji'      => ['😀', 'Emoji', 'emoji-log'],
    'role'       => ['🎭', 'Rol', 'rol-log'],
    'reaction'   => ['💬', 'Tepki', 'tepki-log'],
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $prefix = trim((string)($_POST['prefix'] ?? '.')) ?: '.';
    $logChannel = trim((string)($_POST['log_channel'] ?? ''));
    $roleLogChannel = trim((string)($_POST['role_log_channel'] ?? ''));
    $autoRole = trim((string)($_POST['auto_role'] ?? ''));
    $logDisplayName = trim((string)($_POST['log_display_name'] ?? ''));
    $logAvatarUrl = trim((string)($_POST['log_avatar_url'] ?? ''));

    if ($logAvatarUrl !== '' && !preg_match('~^https?://~i', $logAvatarUrl)) {
        $error = 'Log avatar URL geçerli bir http/https bağlantısı olmalıdır.';
    }

    if ($error === '') {
        try {
            $stmt = $pdo->prepare("INSERT INTO Guild (id, guildId, name, prefix, logChannel, roleLogChannel, autoRole, logDisplayName, logDisplayAvatar)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(guildId) DO UPDATE SET
                    prefix=excluded.prefix,
                    logChannel=excluded.logChannel,
                    roleLogChannel=excluded.roleLogChannel,
                    autoRole=excluded.autoRole,
                    logDisplayName=excluded.logDisplayName,
                    logDisplayAvatar=excluded.logDisplayAvatar");
            $stmt->execute([
                uniqid('guild_'), $guildId, $guildId,
                substr($prefix, 0, 4),
                $logChannel ?: null,
                $roleLogChannel ?: null,
                $autoRole ?: null,
                $logDisplayName !== '' ? mb_substr($logDisplayName, 0, 80) : null,
                $logAvatarUrl ?: null,
            ]);
            $entries = [];
            foreach ($logTypes as $key => $meta) {
                $raw = preg_replace('/\D+/', '', (string)($_POST['log_' . $key] ?? ''));
                $entries[$key] = [
                    'channelId' => substr($raw, 0, 20),
                    'enabled'   => isset($_POST['log_enabled_' . $key]) && $raw !== '',
                ];
            }
            saveLogChannels($entries);
            $message = 'Genel ayarlar ve log kanalı eşlemeleri kaydedildi. Prefix 30 saniye içinde, log kanalları anında geçerlidir.';
        } catch (Exception $e) {
            $error = 'Kaydetme hatası: ' . $e->getMessage();
        }
    }
}

$settings = getGuildSettings();
$logChannels = getLogChannelMap();
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Ayarlar</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Genel Ayarlar</h1>
                <p>Bot prefix'i, log kanalları ve log görünümü gibi temel ayarları yönetin</p>
            </div>
            <div class="eco-header-badges">
                <a href="systems.php" class="btn btn-sm">Sistem Merkezi</a>
            </div>
        </div>

        <?php if ($message): ?><div class="alert alert-success"><?= h($message) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <form method="post">
                <?= csrf_field() ?>
            <div class="grid-2">
                <div class="card">
                    <div class="card-header">Bot ve Sunucu Ayarları</div>
                    <div class="card-body">
                        <div class="form-group">
                            <label>Komut Prefix'i</label>
                            <input type="text" name="prefix" maxlength="4" value="<?= h($settings['prefix'] ?? '.') ?>" placeholder=".">
                            <div class="field-hint">Örnek: <code>.</code>, <code>!</code>, <code>?</code>. Tüm prefix komutları bu karakterle başlar.</div>
                        </div>
                        <div class="form-group">
                            <label>Genel/Mod Log Kanalı ID</label>
                            <input type="text" name="log_channel" value="<?= h($settings['logChannel'] ?? '') ?>" placeholder="Boş bırakılabilir">
                            <div class="field-hint">Moderasyon ve sistem olayları için varsayılan log kanalı. (<code>.logchannel</code> / <code>.mod-log</code>)</div>
                        </div>
                        <div class="form-group">
                            <label>Rol Log Kanalı ID</label>
                            <input type="text" name="role_log_channel" value="<?= h($settings['roleLogChannel'] ?? '') ?>" placeholder="Boş bırakılabilir">
                            <div class="field-hint">Rol verme/alma ve rol değişiklik kayıtları için kanal. (<code>.rol-log</code>)</div>
                        </div>
                        <div class="form-group">
                            <label>Otomatik Rol ID (Legacy/Genel)</label>
                            <input type="text" name="auto_role" value="<?= h($settings['autoRole'] ?? '') ?>" placeholder="Boş bırakılabilir">
                            <div class="field-hint">Genel otomatik rol alanı. Detaylı karşılama/oto-rol ayarları için <a href="welcome.php">Karşılama & Ayrılma</a> sayfasını kullanın.</div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">Log Görünümü (Webhook)</div>
                    <div class="card-body">
                        <div class="notice info" style="margin-bottom:14px;">
                            Bazı log mesajları webhook üzerinden gönderildiğinde bu isim ve avatar kullanılabilir. Boş bırakılırsa bot varsayılan görünümünü kullanır.
                        </div>
                        <div class="form-group">
                            <label>Log Görünen Adı</label>
                            <input type="text" name="log_display_name" value="<?= h($settings['logDisplayName'] ?? '') ?>" maxlength="80" placeholder="Örn: ASPHODEL Log">
                            <div class="field-hint"><code>.log-gorunum ayarla &lt;isim&gt; &lt;avatarURL&gt;</code> komutuyla da ayarlanabilir.</div>
                        </div>
                        <div class="form-group">
                            <label>Log Avatar URL</label>
                            <input type="text" name="log_avatar_url" value="<?= h($settings['logDisplayAvatar'] ?? '') ?>" placeholder="https://...">
                            <div class="field-hint">Webhook log mesajlarında kullanılacak görsel URL'si.</div>
                        </div>
                        <div class="kv-list" style="margin-top:10px;">
                            <div class="kv"><span class="k">Sunucu ID</span><span class="v mono"><?= h($guildId) ?></span></div>
                            <div class="kv"><span class="k">Sunucu Adı</span><span class="v"><?= h($settings['name'] ?? $guildId) ?></span></div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" id="log-kanallari">
                <div class="card-header">Micup Log Kanalları (17 tür)</div>
                <div class="card-body">
                    <div class="notice info" style="margin-bottom:14px;">
                        Her log türü ayrı bir kanala yönlendirilebilir. <strong>Boş bırakılan veya kapalı olan türler genel log kanalına</strong> düşer.
                        Kanal ID'si girip kutuyu işaretleyin; değişiklikler bot tarafından ~30 saniye içinde algılanır.
                        Önerilen kanal adları sunucu şablonundaki isimlerdir; bot ID ile gönderim yaptığı için kanal adını değiştirmeniz gerekmez.
                    </div>
                    <div class="table-wrap">
                        <table class="table">
                            <thead>
                                <tr><th>Aktif</th><th>Log Türü</th><th>Önerilen Kanal</th><th>Kanal ID</th></tr>
                            </thead>
                            <tbody>
                            <?php foreach ($logTypes as $key => $meta): ?>
                                <?php
                                    $current = $logChannels[$key] ?? ['channelId' => '', 'enabled' => false];
                                    $checked = !empty($current['enabled']) && !empty($current['channelId']);
                                ?>
                                <tr>
                                    <td><input type="checkbox" name="log_enabled_<?= h($key) ?>" value="1" <?= $checked ? 'checked' : '' ?>></td>
                                    <td><?= h($meta[0] . ' ' . $meta[1]) ?></td>
                                    <td><code><?= h($meta[2]) ?></code></td>
                                    <td><input type="text" name="log_<?= h($key) ?>" value="<?= h($current['channelId'] ?? '') ?>" placeholder="Kanal ID veya boş"></td>
                                </tr>
                            <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">Kaydet</div>
                <div class="card-body">
                    <p class="muted" style="margin-bottom:14px;">Değişiklikler bot veritabanına yazılır. Bazı sistemlerin detaylı ayarları için Sistem Merkezi'ndeki ilgili panelleri kullanın.</p>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary">Genel Ayarları Kaydet</button>
                        <a href="systems.php" class="btn">Sistem Merkezi</a>
                        <a href="setup.php" class="btn">Kurulum</a>
                    </div>
                </div>
            </div>
        </form>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
