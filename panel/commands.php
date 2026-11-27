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

$commands = getAllCommands();
$q = trim($_GET['q'] ?? '');
$cat = trim($_GET['cat'] ?? '');

$categories = [];
foreach ($commands as $c) { $categories[$c['category']] = true; }
$categories = array_keys($categories);
sort($categories);

$filtered = array_values(array_filter($commands, function($c) use ($q, $cat) {
    if ($cat !== '' && ($c['category'] ?? '') !== $cat) return false;
    if ($q === '') return true;
    $hay = ($c['name'] ?? '') . ' ' . ($c['description'] ?? '') . ' ' . ($c['usage'] ?? '') . ' ' . ($c['category'] ?? '') . ' ' . ($c['roleCategory'] ?? '');
    $needle = function_exists('mb_strtolower') ? mb_strtolower($q, 'UTF-8') : strtolower($q);
    $hay = function_exists('mb_strtolower') ? mb_strtolower($hay, 'UTF-8') : strtolower($hay);
    return strpos($hay, $needle) !== false;
}));

$settings = getSettings();
$prefix = $settings['prefix'] ?? '.';
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Komutlar</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Komut Kütüphanesi</h1>
                <p>Botun prefix komutlarını, açıklamalarını ve kullanım örneklerini inceleyin</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill">⚡ Prefix: <?= h($prefix) ?></span>
                <span class="pill">📚 <?= count($filtered) ?> / <?= count($commands) ?> komut</span>
            </div>
        </div>

        <div class="card">
            <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <span>Komut Listesi</span>
                <form method="get" class="inline-filter" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <input type="text" name="q" class="search-input" value="<?= h($q) ?>" placeholder="Komut, açıklama veya kullanım ara...">
                    <select name="cat" onchange="this.form.submit()" style="padding:9px 12px;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;color:var(--text);font-family:inherit;">
                        <option value="">Tüm kategoriler</option>
                        <?php foreach ($categories as $c): ?>
                            <option value="<?= h($c) ?>" <?= $cat === $c ? 'selected' : '' ?>><?= h($c) ?></option>
                        <?php endforeach; ?>
                    </select>
                    <button type="submit" class="btn btn-sm btn-primary">Filtrele</button>
                    <?php if ($q !== '' || $cat !== ''): ?><a href="commands.php" class="btn btn-sm">Temizle</a><?php endif; ?>
                </form>
            </div>
            <div class="card-body">
                <div class="notice" style="margin-bottom:14px;">
                    Bazı komutların birden fazla alias'ı (takma adı) vardır. Oto cevap sistemi yalnızca <a href="autoreply.php">Oto Cevap</a> panelinden, özel komutlar <a href="customcommands.php">Özel Komutlar</a> panelinden yönetilir. Komutları sunucu bazında açıp kapatmak için <a href="commandsettings.php">Komut Ayarları</a> sayfasını kullanın.
                </div>
                <div class="table-wrap">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>Komut</th>
                                <th>Açıklama</th>
                                <th>Kategori</th>
                                <th>Yetki</th>
                                <th>Kullanım</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php if (empty($filtered)): ?>
                                <tr><td colspan="5" class="muted">Aramanızla eşleşen komut bulunamadı.</td></tr>
                            <?php else: ?>
                                <?php foreach ($filtered as $cmd): ?>
                                    <tr>
                                        <td><code><?= h($prefix . $cmd['name']) ?></code></td>
                                        <td><?= h($cmd['description']) ?></td>
                                        <td><span class="badge badge-info"><?= h($cmd['category']) ?></span></td>
                                        <td><span class="badge badge-warning"><?= h($cmd['roleCategory']) ?></span></td>
                                        <td><code><?= h($cmd['usage']) ?></code></td>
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
