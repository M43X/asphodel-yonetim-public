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

$stats = getDashboardStats();
$settings = getSettings();
$guildId = getCurrentGuildId();
$guildName = $settings['guild_name'] ?? ($settings['name'] ?? '');
$prefix = $settings['prefix'] ?? '.';

$register = getRegisterConfig($guildId);
$welcome = getWelcomeConfigFull($guildId);
$filter = getFilterConfig($guildId);
$level = getLevelConfig($guildId);
$warn = getWarnConfig($guildId);
$account = getAccountGuardConfig($guildId);
$guard = getGuardSettings();
$invite = getInviteTrackerConfig($guildId);
$starboard = getStarboardConfig($guildId);
$verification = getVerificationConfig($guildId);
$reactionRoles = getReactionRoles($guildId);
$guardOn = 0;
foreach (['urlGuardEnabled','channelGuardEnabled','roleGuardEnabled','botGuardEnabled','webhookGuardEnabled','emojiGuardEnabled','antiSpamEnabled','antiRaidEnabled'] as $k) if (!empty($guard[$k])) $guardOn++;

function sp(bool $on): string { return '<span class="pill ' . ($on ? 'pill-success' : 'pill-danger') . '">' . ($on ? 'Açık' : 'Kapalı') . '</span>'; }
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Dashboard</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Dashboard</h1>
                <p><?= $guildName ? h($guildName) . ' · ' : '' ?>Sunucu: <code><?= h($guildId) ?></code> · Prefix: <code><?= h($prefix) ?></code></p>
            </div>
            <div class="eco-header-badges">
                <a href="systems.php" class="btn btn-sm btn-primary">Sistem Merkezi</a>
                <a href="settings.php" class="btn btn-sm">Ayarlar</a>
            </div>
        </div>

        <div class="stats-grid">
            <div class="stat-card accent-blue"><div class="stat-icon">&#128101;</div><div class="stat-info"><h3><?= number_format($stats['guildMembers'] ?? 0) ?></h3><p>Sunucu Uyeleri</p></div></div>
            <div class="stat-card accent-green"><div class="stat-icon">&#9989;</div><div class="stat-info"><h3><?= number_format($stats['members'] ?? 0) ?></h3><p>Kayitli Uyeler</p></div></div>
            <div class="stat-card accent-green"><div class="stat-icon">⚡</div><div class="stat-info"><h3><?= number_format($stats['commands'] ?? 0) ?></h3><p>Komut Çalıştırma</p></div></div>
            <div class="stat-card accent-gold"><div class="stat-icon">⚠️</div><div class="stat-info"><h3><?= number_format($stats['warnings'] ?? 0) ?></h3><p>Aktif Uyarı</p></div></div>
            <div class="stat-card accent-red"><div class="stat-icon">🔨</div><div class="stat-info"><h3><?= number_format($stats['cases'] ?? 0) ?></h3><p>Moderasyon Kaydı</p></div></div>
            <div class="stat-card"><div class="stat-icon">🚪</div><div class="stat-info"><h3><?= number_format($stats['rooms'] ?? 0) ?></h3><p>Aktif Özel Oda</p></div></div>
        </div>

        <div class="eco-grid">
            <div class="card">
                <div class="card-header">Son Komut Aktiviteleri</div>
                <div class="card-body">
                    <div class="table-wrap">
                        <table class="table">
                            <thead><tr><th>Komut</th><th>Kullanıcı</th><th>Durum</th><th>Tarih</th></tr></thead>
                            <tbody>
                                <?php if (empty($stats['recent_commands'])): ?>
                                    <tr><td colspan="4" class="muted">Henüz komut kaydı yok.</td></tr>
                                <?php else: ?>
                                    <?php foreach ($stats['recent_commands'] as $cmd): ?>
                                        <tr>
                                            <td><code><?= h($prefix . $cmd['commandName']) ?></code></td>
                                            <td><?= h($cmd['userName']) ?></td>
                                            <td><span class="badge badge-<?= $cmd['success'] ? 'success' : 'danger' ?>"><?= $cmd['success'] ? 'Başarılı' : 'Hata' ?></span></td>
                                            <td class="muted"><?= h($cmd['executedAt']) ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                <?php endif; ?>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">Sistem Durumu</div>
                <div class="card-body">
                    <div class="kv-list">
                        <div class="kv"><span class="k">📝 Kayıt Sistemi</span><span class="v"><?= sp(!empty($register['enabled'])) ?></span></div>
                        <div class="kv"><span class="k">👋 Karşılama Sistemi</span><span class="v"><?= sp(!empty($welcome['enabled'])) ?></span></div>
                        <div class="kv"><span class="k">🧹 Mesaj Filtreleri</span><span class="v"><?= sp(!empty($filter['badWordEnabled']) || !empty($filter['adEnabled']) || !empty($filter['capsEnabled']) || trim($filter['mediaChannels'] ?? '[]',' []"') !== '') ?></span></div>
                        <div class="kv"><span class="k">⭐ Seviye Sistemi</span><span class="v"><?= sp((int)($level['enabled'] ?? 1) === 1) ?></span></div>
                        <div class="kv"><span class="k">⚠️ Uyarı Sistemi</span><span class="v"><?= sp((int)($warn['enabled'] ?? 1) === 1) ?></span></div>
                        <div class="kv"><span class="k">🛡️ Hesap Koruma</span><span class="v"><?= sp(!empty($account['enabled'])) ?></span></div>
                        <div class="kv"><span class="k">📨 Davet Takibi</span><span class="v"><?= sp(!empty($invite['enabled'])) ?></span></div>
                        <div class="kv"><span class="k">⭐ Starboard</span><span class="v"><?= sp(!empty($starboard['enabled'])) ?></span></div>
                        <div class="kv"><span class="k">✅ Doğrulama</span><span class="v"><?= sp(!empty($verification['enabled'])) ?></span></div>
                        <div class="kv"><span class="k">😀 Tepki Rol</span><span class="v"><span class="pill"><?= count($reactionRoles) ?> kural</span></span></div>
                        <div class="kv"><span class="k">🔒 Guard Modülleri</span><span class="v"><span class="pill"><?= $guardOn ?>/8 aktif</span></span></div>
                    </div>
                    <div class="form-actions" style="margin-top:14px;">
                        <a href="systems.php" class="btn btn-primary">Sistemleri Yönet</a>
                    </div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Hızlı Erişim Panelleri</div>
            <div class="card-body">
                <div class="system-cards">
                    <a class="system-card" href="register.php"><div class="system-card-title"><span class="system-icon">📝</span> Kayıt Sistemi</div><p>Butonlu kayıt, roller, tag ve kayıt kanalı ayarları.</p></a>
                    <a class="system-card" href="welcome.php"><div class="system-card-title"><span class="system-icon">👋</span> Karşılama & Ayrılma</div><p>Giriş/çıkış mesajları, etiket, oto-tag ve oto-rol.</p></a>
                    <a class="system-card" href="filters.php"><div class="system-card-title"><span class="system-icon">🧹</span> Mesaj Filtreleri</div><p>Küfür, reklam, caps, yasaklı kelime ve medya kanalları.</p></a>
                    <a class="system-card" href="levels.php"><div class="system-card-title"><span class="system-icon">⭐</span> Seviye Sistemi</div><p>XP sistemi, duyurular ve level log kanalı.</p></a>
                    <a class="system-card" href="warnings.php"><div class="system-card-title"><span class="system-icon">⚠️</span> Uyarı Sistemi</div><p>Uyarı limiti ve otomatik ceza aksiyonları.</p></a>
                    <a class="system-card" href="accountguard.php"><div class="system-card-title"><span class="system-icon">🛡️</span> Hesap Koruma</div><p>Yeni/sahte hesap yaşı kontrolü ve aksiyonlar.</p></a>
                    <a class="system-card" href="customcommands.php"><div class="system-card-title"><span class="system-icon">🧩</span> Özel Komutlar</div><p>Sunucuya özel prefix komutları oluşturun ve yönetin.</p></a>
                    <a class="system-card" href="autoreply.php"><div class="system-card-title"><span class="system-icon">🤖</span> Oto Cevap</div><p>Belirli kelimelere otomatik yanıt kuralları (panelden).</p></a>
                    <a class="system-card" href="economy.php"><div class="system-card-title"><span class="system-icon">💰</span> Ekonomi & Oyunlar</div><p>Coin sistemi, market ve oyun ayarları.</p></a>
                    <a class="system-card" href="guard.php"><div class="system-card-title"><span class="system-icon">🔒</span> Guard</div><p>URL, spam, raid ve sunucu koruma modülleri.</p></a>
                    <a class="system-card" href="commands.php"><div class="system-card-title"><span class="system-icon">📚</span> Komut Listesi</div><p>Tüm komutlar, açıklamalar ve kullanım örnekleri.</p></a>
                    <a class="system-card" href="commandsettings.php"><div class="system-card-title"><span class="system-icon">🧩</span> Komut Ayarları</div><p>Komutları sunucu bazında açıp kapatın.</p></a>
                    <a class="system-card" href="invites.php"><div class="system-card-title"><span class="system-icon">📨</span> Davet Takibi</div><p>Davet eden istatistikleri ve davet kayıtları.</p></a>
                    <a class="system-card" href="reactionroles.php"><div class="system-card-title"><span class="system-icon">😀</span> Tepki Rol</div><p>Emoji tepkisi ile rol verme/alma kuralları.</p></a>
                    <a class="system-card" href="starboard.php"><div class="system-card-title"><span class="system-icon">⭐</span> Starboard</div><p>Popüler mesajları yıldız panosunda öne çıkarın.</p></a>
                    <a class="system-card" href="verification.php"><div class="system-card-title"><span class="system-icon">✅</span> Doğrulama</div><p>Butonlu doğrulama paneli ve rol ayarları.</p></a>
                    <a class="system-card" href="reminders.php"><div class="system-card-title"><span class="system-icon">⏰</span> Hatırlatıcılar</div><p>Bekleyen ve teslim edilen hatırlatıcı kayıtları.</p></a>
                    <a class="system-card" href="logs.php"><div class="system-card-title"><span class="system-icon">📜</span> Log & Denetim</div><p>Komut, vaka, mesaj, üye, rol ve daha fazla log.</p></a>
                    <a class="system-card" href="rooms.php"><div class="system-card-title"><span class="system-icon">🚪</span> Özel Odalar</div><p>Geçici özel oda sistemi ve aktif odalar.</p></a>
                </div>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
