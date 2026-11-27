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

$guildId = getCurrentGuildId();
$rankings = getLevelRankings($guildId);
$economy = getEconomyRankings($guildId);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Sıralamalar</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header">
            <h1>Sıralamalar</h1>
            <p>En aktif ve en zengin üyeler</p>
        </div>

        <div class="card">
            <div class="card-header">Seviye Sıralaması</div>
            <div class="card-body">
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Sıra</th><th>Kullanıcı</th><th>Seviye</th><th>XP</th><th>Mesaj</th><th>Ses (dk)</th></tr></thead>
                        <tbody>
                            <?php if (empty($rankings)): ?>
                                <tr><td colspan="6" class="muted">Henüz seviye verisi yok.</td></tr>
                            <?php else: ?>
                                <?php foreach ($rankings as $i => $rank): ?>
                                    <tr>
                                        <td><span class="rank-badge rank-<?= $i < 3 ? $i + 1 : 'n' ?>"><?= $i + 1 ?></span></td>
                                        <td><?= h($rank['userName']) ?></td>
                                        <td><strong><?= h($rank['level']) ?></strong></td>
                                        <td><?= number_format((int)$rank['xp']) ?></td>
                                        <td><?= number_format((int)$rank['messages']) ?></td>
                                        <td><?= number_format((int)($rank['voiceTime'] ?? 0) / 60, 1) ?></td>
                                    </tr>
                                <?php endforeach; ?>
                            <?php endif; ?>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Ekonomi Sıralaması</div>
            <div class="card-body">
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Sıra</th><th>Kullanıcı</th><th>Bakiye</th><th>Kazanılan</th><th>Harcanan</th></tr></thead>
                        <tbody>
                            <?php if (empty($economy)): ?>
                                <tr><td colspan="5" class="muted">Henüz ekonomi verisi yok.</td></tr>
                            <?php else: ?>
                                <?php foreach ($economy as $i => $row): ?>
                                    <tr>
                                        <td><span class="rank-badge rank-<?= $i < 3 ? $i + 1 : 'n' ?>"><?= $i + 1 ?></span></td>
                                        <td><?= h($row['userName']) ?></td>
                                        <td><strong><?= number_format((int)$row['balance']) ?></strong></td>
                                        <td class="text-success">+<?= number_format((int)$row['totalEarned']) ?></td>
                                        <td class="text-danger">-<?= number_format((int)$row['totalSpent']) ?></td>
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
