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
$settings = getSettings();

$register = getRegisterConfig($guildId);
$welcome = getWelcomeConfigFull($guildId);
$filter = getFilterConfig($guildId);
$level = getLevelConfig($guildId);
$warn = getWarnConfig($guildId);
$account = getAccountGuardConfig($guildId);
$guard = getGuardSettings();
$invite = getInviteTrackerConfig($guildId);
$reactionRoles = getReactionRoles($guildId);
$starboard = getStarboardConfig($guildId);
$verification = getVerificationConfig($guildId);
$remindersPending = getReminders($guildId, true, 999);

$guardOn = 0;
foreach (['urlGuardEnabled','channelGuardEnabled','roleGuardEnabled','botGuardEnabled','webhookGuardEnabled','emojiGuardEnabled','antiSpamEnabled','antiRaidEnabled'] as $k) {
    if (!empty($guard[$k])) $guardOn++;
}

function onOffPill(bool $on): string {
    return '<span class="pill ' . ($on ? 'pill-success' : 'pill-danger') . '">' . ($on ? 'Açık' : 'Kapalı') . '</span>';
}
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Sistemler</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Sistem Merkezi</h1>
                <p>Tüm bot sistemlerini tek yerden yönetin ve yapılandırın</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill">⚡ Prefix: <?= h($settings['prefix'] ?? '.') ?></span>
                <span class="pill">🆔 <?= h($guildId) ?></span>
            </div>
        </div>

        <div class="hero">
            <h2>Hızlı Genel Bakış</h2>
            <p>Sunucunuzun kayıt, karşılama, koruma, filtre, seviye ve uyarı sistemlerini buradan yapılandırabilirsiniz. Ayarlar bot veritabanına kaydedilir ve komutlarla uyumlu çalışır.</p>
        </div>

        <div class="system-cards">
            <a class="system-card" href="register.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">📝</span> Kayıt Sistemi</div>
                    <?= onOffPill((int)($register['enabled'] ?? 0) === 1) ?>
                </div>
                <p>Butonlu kız/erkek kayıt akışı, kayıt kanalı, roller, tag ve kayıt mesajı ayarları.</p>
                <div class="system-card-meta">
                    <span class="tag">Kanal: <?= !empty($register['channelId']) ? 'Ayarlandı' : 'Yok' ?></span>
                    <span class="tag">Tag: <?= !empty($register['tag']) ? h($register['tag']) : 'Yok' ?></span>
                </div>
            </a>

            <a class="system-card" href="welcome.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">👋</span> Karşılama & Ayrılma</div>
                    <?= onOffPill((int)($welcome['enabled'] ?? 0) === 1) ?>
                </div>
                <p>Giriş/çıkış mesajları, karşılama ve ayrılma kanalları, etiket kanalı, oto-tag ve oto-rol.</p>
                <div class="system-card-meta">
                    <span class="tag">Giriş: <?= !empty($welcome['channelId']) ? 'Ayarlandı' : 'Yok' ?></span>
                    <span class="tag">Çıkış: <?= !empty($welcome['leaveChannelId']) ? 'Ayarlandı' : 'Yok' ?></span>
                </div>
            </a>

            <a class="system-card" href="filters.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">🧹</span> Mesaj Filtreleri</div>
                    <?php $fAny = !empty($filter['badWordEnabled']) || !empty($filter['adEnabled']) || !empty($filter['capsEnabled']) || (trim($filter['mediaChannels'] ?? '[]',' []"') !== ''); ?>
                    <?= onOffPill($fAny) ?>
                </div>
                <p>Küfür, reklam, caps filtresi, yasaklı kelimeler, beyaz liste, aksiyon ve medya-only kanalları.</p>
                <div class="system-card-meta">
                    <span class="tag">Aksiyon: <?= h($filter['action'] ?? 'delete') ?></span>
                </div>
            </a>

            <a class="system-card" href="levels.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">⭐</span> Seviye Sistemi</div>
                    <?= onOffPill((int)($level['enabled'] ?? 1) === 1) ?>
                </div>
                <p>XP/seviye sistemini açıp kapatın, seviye atlama duyurusunu ve level log kanalını ayarlayın.</p>
                <div class="system-card-meta">
                    <span class="tag">Duyuru: <?= !empty($level['announce']) ? 'Açık' : 'Kapalı' ?></span>
                </div>
            </a>

            <a class="system-card" href="warnings.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">⚠️</span> Uyarı Sistemi</div>
                    <?= onOffPill((int)($warn['enabled'] ?? 1) === 1) ?>
                </div>
                <p>Uyarı limiti aşıldığında otomatik susturma, atma veya yasaklama eylemlerini yapılandırın.</p>
                <div class="system-card-meta">
                    <span class="tag">Limit: <?= (int)($warn['limit'] ?? 3) ?></span>
                    <span class="tag">Eylem: <?= h($warn['action'] ?? 'mute') ?></span>
                </div>
            </a>

            <a class="system-card" href="accountguard.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">🛡️</span> Hesap Koruma</div>
                    <?= onOffPill((int)($account['enabled'] ?? 0) === 1) ?>
                </div>
                <p>Yeni açılmış/sahte hesaplara karşı minimum hesap yaşı kontrolü ve otomatik aksiyon.</p>
                <div class="system-card-meta">
                    <span class="tag">Min yaş: <?= (int)($account['minAgeDays'] ?? 7) ?> gün</span>
                    <span class="tag">Eylem: <?= h($account['action'] ?? 'kick') ?></span>
                </div>
            </a>

            <a class="system-card" href="guard.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">🔒</span> Guard Koruması</div>
                    <?= onOffPill($guardOn > 0) ?>
                </div>
                <p>URL, kanal, rol, bot, webhook, emoji, anti-spam ve anti-raid koruma modülleri.</p>
                <div class="system-card-meta">
                    <span class="tag"><?= $guardOn ?>/8 modül aktif</span>
                </div>
            </a>

            <a class="system-card" href="settings.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">⚙️</span> Genel Ayarlar</div>
                    <span class="pill">Bot</span>
                </div>
                <p>Prefix, log kanalı, otomatik rol ve log görünümü gibi genel sunucu/bot ayarları.</p>
                <div class="system-card-meta">
                    <span class="tag">Prefix: <?= h($settings['prefix'] ?? '.') ?></span>
                </div>
            </a>

            <a class="system-card" href="roles.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">🎭</span> Yetki Rolleri</div>
                    <span class="pill">Bot</span>
                </div>
                <p>Bot komut yetkileri için KURUCU / YONETIM / YT / USER rol kategorilerini yönetin.</p>
                <div class="system-card-meta">
                    <span class="tag">Komut yetkilendirmesi</span>
                </div>
            </a>

            <a class="system-card" href="invites.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">📨</span> Davet Takibi</div>
                    <?= onOffPill((int)($invite['enabled'] ?? 0) === 1) ?>
                </div>
                <p>Kim kimi davet etti, aktif/ayrılan ve şüpheli davet istatistiklerini görüntüleyin ve log kanalını ayarlayın.</p>
                <div class="system-card-meta">
                    <span class="tag">Log: <?= !empty($invite['logChannelId']) ? 'Ayarlandı' : 'Yok' ?></span>
                </div>
            </a>

            <a class="system-card" href="reactionroles.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">😀</span> Tepki Rol</div>
                    <span class="pill"><?= count($reactionRoles) ?> kural</span>
                </div>
                <p>Mesajlara emoji tepkisi ile rol verme/alma (reaction role) kurallarını yönetin.</p>
                <div class="system-card-meta">
                    <span class="tag">Toggle / Add / Remove</span>
                </div>
            </a>

            <a class="system-card" href="starboard.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">⭐</span> Starboard</div>
                    <?= onOffPill((int)($starboard['enabled'] ?? 0) === 1) ?>
                </div>
                <p>Belirli sayıda tepki alan mesajları starboard kanalında öne çıkarın.</p>
                <div class="system-card-meta">
                    <span class="tag">Eşik: <?= (int)($starboard['threshold'] ?? 3) ?></span>
                    <span class="tag">Emoji: <?= h($starboard['emoji'] ?? '⭐') ?></span>
                </div>
            </a>

            <a class="system-card" href="verification.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">✅</span> Doğrulama</div>
                    <?= onOffPill((int)($verification['enabled'] ?? 0) === 1) ?>
                </div>
                <p>Butona basarak rol verme (üye doğrulama) panelini ve doğrulama rolünü yapılandırın.</p>
                <div class="system-card-meta">
                    <span class="tag">Rol: <?= !empty($verification['roleId']) ? 'Ayarlandı' : 'Yok' ?></span>
                </div>
            </a>

            <a class="system-card" href="reminders.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">⏰</span> Hatırlatıcılar</div>
                    <span class="pill"><?= count($remindersPending) ?> bekleyen</span>
                </div>
                <p>Kullanıcıların oluşturduğu hatırlatıcıları görüntüleyin ve yönetin.</p>
                <div class="system-card-meta">
                    <span class="tag">Komut: .hatırlat</span>
                </div>
            </a>

            <a class="system-card" href="commandsettings.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">🧩</span> Komut Ayarları</div>
                    <span class="pill">Panel</span>
                </div>
                <p>Komutları sunucu bazında açıp kapatın. Devre dışı bırakılan komutlar bot tarafından yok sayılır.</p>
                <div class="system-card-meta">
                    <span class="tag">Aç/Kapat yönetimi</span>
                </div>
            </a>

            <a class="system-card" href="logs.php">
                <div class="system-card-head">
                    <div class="system-card-title"><span class="system-icon">📜</span> Log & Denetim</div>
                    <span class="pill">Görüntüleyici</span>
                </div>
                <p>Komut, vaka, uyarı, mesaj, üye, rol, kanal, sunucu ve ses loglarını inceleyin.</p>
                <div class="system-card-meta">
                    <span class="tag">Detaylı audit görünümü</span>
                </div>
            </a>
        </div>

        <div class="card" style="margin-top:20px;">
            <div class="card-header">Yapılandırma Notları</div>
            <div class="card-body">
                <div class="grid-2">
                    <div class="notice info"><strong>Panel & Bot Senkron:</strong> Bu sayfalardaki ayarlar doğrudan botun veritabanına yazılır. Bot komutlarıyla yapılan değişiklikler de panelde görünür.</div>
                    <div class="notice"><strong>İpucu:</strong> ID alanlarına Micup kanal/rol ID'lerini girebilirsiniz. Kayıt sistemi açılmadan önce gerekli roller ve kayıt kanalı ayarlanmalıdır.</div>
                </div>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
