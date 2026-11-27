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

$message = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $guildId = trim((string)($_POST['guild_id'] ?? ''));
    $guildName = trim((string)($_POST['guild_name'] ?? '')) ?: $guildId;
    $prefix = trim((string)($_POST['prefix'] ?? '.')) ?: '.';

    if (empty($guildId)) {
        $error = 'Sunucu ID gereklidir.';
    } else {
        try {
            $config = getPanelConfig();
            $config['guild_id'] = $guildId;
            savePanelConfig($config);

            $stmt = $pdo->prepare("INSERT INTO Guild (id, guildId, name, prefix) VALUES (?, ?, ?, ?)
                ON CONFLICT(guildId) DO UPDATE SET name=excluded.name, prefix=excluded.prefix");
            $stmt->execute([uniqid('guild_'), $guildId, $guildName, substr($prefix, 0, 4)]);

            $message = 'Kurulum kaydedildi. Bot tokeni için kök .env dosyasını kullanın.';
        } catch (Exception $e) {
            $error = 'Kaydetme hatası: ' . $e->getMessage();
        }
    }
}

$settings = getSettings();
$guilds = $pdo->query("SELECT guildId, name, prefix FROM Guild ORDER BY name")->fetchAll();
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Kurulum</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header">
            <h1>Bot Kurulumu</h1>
            <p>Bot ayarlarını yapılandırın</p>
        </div>

        <?php if ($message): ?><div class="alert alert-success"><?= h($message) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-error"><?= h($error) ?></div><?php endif; ?>

        <div class="card">
            <div class="card-header">Genel Ayarlar</div>
            <div class="card-body">
                <form method="POST">
                <?= csrf_field() ?>
                    <div class="form-group">
                        <label>Sunucu ID</label>
                        <input type="text" name="guild_id" value="<?= h($settings['guild_id'] ?? '') ?>" required>
                    </div>
                    <div class="form-group">
                        <label>Sunucu Adı</label>
                        <input type="text" name="guild_name" value="<?= h($settings['guild_name'] ?? '') ?>">
                    </div>
                    <div class="form-group">
                        <label>Prefix</label>
                        <input type="text" name="prefix" maxlength="4" value="<?= h($settings['prefix'] ?? '.') ?>" required>
                    </div>
                    <button type="submit" class="btn btn-primary">Kaydet</button>
                </form>
                <p class="subtitle">Bot tokeni artık panelde saklanmaz; güvenlik için <code>.env</code> dosyasındaki <code>MICUP_TOKEN</code> kullanılır.</p>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Kayıtlı Sunucular</div>
            <div class="card-body">
                <table class="table">
                    <thead><tr><th>ID</th><th>Ad</th><th>Prefix</th></tr></thead>
                    <tbody>
                        <?php foreach ($guilds as $g): ?>
                            <tr><td><?= h($g['guildId']) ?></td><td><?= h($g['name']) ?></td><td><?= h($g['prefix']) ?></td></tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
