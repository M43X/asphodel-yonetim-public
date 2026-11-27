<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
require_once __DIR__ . '/includes/security.php';
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/auth.php';

if (!isLoggedIn()) {
    header('Location: index.php');
    exit;
}

$members = getGuildMembers(getCurrentGuildId());
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Üyeler</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header">
            <h1>Sunucu Üyeleri</h1>
            <p>Bot, gateway üzerinden tüm sunucu üyelerini senkronize eder (10 dakikada bir ve girişte)</p>
        </div>

        <div class="card">
            <div class="card-header">Toplam <?= number_format(count($members)) ?> üye</div>
            <div class="card-body">
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>ID</th><th>Kullanıcı Adı</th><th>Tür</th><th>Kayıt Durumu</th><th>Kaydeden</th><th>Kayıt Tarihi</th></tr></thead>
                        <tbody>
                            <?php if (empty($members)): ?>
                                <tr><td colspan="6" class="muted">Henüz senkronize üye yok. Bot giriş yaptığında üyeler yüklenecek.</td></tr>
                            <?php else: ?>
                                <?php foreach ($members as $member): ?>
                                    <tr>
                                        <td><code><?= h($member['userId']) ?></code></td>
                                        <td><?= h($member['userName']) ?></td>
                                        <td><?= $member['isBot'] ? 'Bot' : 'Üye' ?></td>
                                        <td><?= $member['registeredAt'] ? 'Kayıtlı' : 'Kayıtsız' ?></td>
                                        <td><?= h($member['registeredBy'] ?? '-') ?></td>
                                        <td class="muted"><?= h($member['registeredAt'] ?? '-') ?></td>
                                    </tr>
                                <?php endforeach; ?>
                            <?php endif; ?>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
