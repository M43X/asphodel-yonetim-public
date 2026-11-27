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
        saveInviteTrackerConfig($guildId, [
            'enabled' => isset($_POST['enabled']) ? 1 : 0,
            'logChannelId' => trim($_POST['logChannelId'] ?? ''),
        ]);
        $success = 'Davet takip ayarları kaydedildi.';
    } catch (Throwable $e) { $error = 'Kaydedilemedi: ' . $e->getMessage(); }
}

$cfg = getInviteTrackerConfig($guildId);
$stats = getInviteStats($guildId);
$top = getTopInviters($guildId, 20);
$recent = getRecentInviteJoins($guildId, 30);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Davet Takibi</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>
<div class="container">
    <div class="page-header eco-header">
        <div>
            <h1>Davet Takibi</h1>
            <p>Kim kimi davet etti, aktif/ayrılan ve şüpheli davet istatistiklerini yönetin</p>
        </div>
        <div class="eco-header-badges">
            <span class="pill <?= !empty($cfg['enabled']) ? 'pill-success' : 'pill-danger' ?>"><?= !empty($cfg['enabled']) ? 'Açık' : 'Kapalı' ?></span>
            <span class="pill">Toplam: <?= number_format((int)($stats['total'] ?? 0)) ?></span>
        </div>
    </div>

    <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

    <div class="stats-grid">
        <div class="stat-card accent-blue"><div class="stat-info"><h3><?= number_format((int)($stats['total'] ?? 0)) ?></h3><p>Toplam Kayıt</p></div></div>
        <div class="stat-card accent-green"><div class="stat-info"><h3><?= number_format((int)($stats['active'] ?? 0)) ?></h3><p>Aktif</p></div></div>
        <div class="stat-card"><div class="stat-info"><h3><?= number_format((int)($stats['left_count'] ?? 0)) ?></h3><p>Ayrılan</p></div></div>
        <div class="stat-card accent-gold"><div class="stat-info"><h3><?= number_format((int)($stats['fake'] ?? 0)) ?></h3><p>Şüpheli (&lt;3 gün)</p></div></div>
    </div>

    <div class="grid-2">
        <div class="card">
            <div class="card-header">Ayarlar</div>
            <div class="card-body">
                <form method="post">
                <?= csrf_field() ?>
                    <div class="form-group"><label class="checkbox-label"><input type="checkbox" name="enabled" <?= !empty($cfg['enabled']) ? 'checked' : '' ?>> Davet takip sistemini etkinleştir</label></div>
                    <div class="form-group"><label>Log Kanal ID</label><input type="text" name="logChannelId" value="<?= h($cfg['logChannelId'] ?? '') ?>" placeholder="Kanal ID (isteğe bağlı)"></div>
                    <p class="muted" style="font-size:13px;margin-bottom:12px;">Not: Botun <code>ManageGuild</code> ve <code>GuildInvites</code> izni olmalıdır. Davet önbelleği bot yeniden başlatıldığında/komutla yenilenir.</p>
                    <div class="form-actions"><button class="btn btn-primary" type="submit">Kaydet</button></div>
                </form>
            </div>
        </div>

        <div class="card">
            <div class="card-header">En Çok Davet Edenler</div>
            <div class="card-body">
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Kullanıcı</th><th>Aktif</th><th>Ayrılan</th><th>Şüpheli</th><th>Toplam</th></tr></thead>
                        <tbody>
                        <?php if (empty($top)): ?>
                            <tr><td colspan="5" class="muted">Henüz veri yok.</td></tr>
                        <?php else: foreach ($top as $t): ?>
                            <tr>
                                <td><?= h(($t['inviterName'] ?? 'Bilinmiyor') . ' (' . ($t['inviterId'] ?? '-') . ')') ?></td>
                                <td><span class="badge badge-success"><?= (int)($t['active'] ?? 0) ?></span></td>
                                <td><?= (int)($t['left_count'] ?? 0) ?></td>
                                <td><?= (int)($t['fake'] ?? 0) ?></td>
                                <td><?= (int)($t['total'] ?? 0) ?></td>
                            </tr>
                        <?php endforeach; endif; ?>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>

    <div class="card" style="margin-top:20px;">
        <div class="card-header">Son Katılımlar (Davet Kaydı)</div>
        <div class="card-body">
            <div class="table-wrap">
                <table class="table">
                    <thead><tr><th>Katılan</th><th>Davet Eden</th><th>Kod</th><th>Şüpheli</th><th>Durum</th><th>Tarih</th></tr></thead>
                    <tbody>
                    <?php if (empty($recent)): ?>
                        <tr><td colspan="6" class="muted">Henüz katılım kaydı yok.</td></tr>
                    <?php else: foreach ($recent as $r): ?>
                        <tr>
                            <td><?= h(($r['userName'] ?? '') . ' (' . ($r['userId'] ?? '') . ')') ?></td>
                            <td><?= h(($r['inviterName'] ?? 'Bilinmiyor')) ?></td>
                            <td><code><?= h($r['inviteCode'] ?? '-') ?></code></td>
                            <td><?= !empty($r['isFake']) ? '<span class="badge badge-warning">Evet</span>' : '<span class="badge">Hayır</span>' ?></td>
                            <td><?= !empty($r['active']) ? '<span class="badge badge-success">Aktif</span>' : '<span class="badge">Ayrıldı</span>' ?></td>
                            <td class="muted"><?= h($r['joinedAt'] ?? '') ?></td>
                        </tr>
                    <?php endforeach; endif; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
