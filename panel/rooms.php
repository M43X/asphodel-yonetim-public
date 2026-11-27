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
$guildId = getCurrentGuildId();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $action = $_POST['action'] ?? '';

    if ($action === 'config') {
        $enabled = isset($_POST['enabled']) ? 1 : 0;
        $triggerName = trim((string)($_POST['trigger_name'] ?? 'Özel Oda Oluştur')) ?: 'Özel Oda Oluştur';
        $defaultName = trim((string)($_POST['default_name'] ?? "{user}'in Odası")) ?: "{user}'in Odası";
        $defaultLimit = max(0, min(99, (int)($_POST['default_limit'] ?? 0)));
        $categoryId = trim((string)($_POST['category_id'] ?? ''));
        $lobbyId = trim((string)($_POST['lobby_id'] ?? ''));

        try {
            $pdo->prepare("INSERT INTO PrivateRoomConfig (id, guildId, enabled, triggerName, defaultName, defaultLimit, categoryId, lobbyChannelId)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, triggerName=excluded.triggerName,
                    defaultName=excluded.defaultName, defaultLimit=excluded.defaultLimit,
                    categoryId=excluded.categoryId, lobbyChannelId=excluded.lobbyChannelId")
                ->execute([uniqid('prc_'), $guildId, $enabled, $triggerName, $defaultName, $defaultLimit,
                    $categoryId ?: null, $lobbyId ?: null]);
            $message = 'Özel oda ayarları kaydedildi.';
        } catch (Exception $e) {
            $error = 'Kaydetme hatası: ' . $e->getMessage();
        }
    } elseif ($action === 'delete' && !empty($_POST['room_id'])) {
        try {
            $stmt = $pdo->prepare("UPDATE PrivateRoom SET removeRequested = 1 WHERE id = ? AND guildId = ?");
            $stmt->execute([$_POST['room_id'], $guildId]);
            $message = 'Silme isteği iletildi (bot 15 saniye içinde odayı silecek).';
        } catch (Exception $e) {
            $error = 'Silme hatası: ' . $e->getMessage();
        }
    }
}

$rooms = getPrivateRooms($guildId);
$config = getPrivateRoomConfig();
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Özel Odalar</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header">
            <h1>Özel Oda Sistemi</h1>
            <p>"<?= h($config['triggerName'] ?? 'Özel Oda Oluştur') ?>" kanalına giren üyeye özel oda açılır</p>
        </div>

        <?php if ($message): ?><div class="alert alert-success"><?= h($message) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-error"><?= h($error) ?></div><?php endif; ?>

        <div class="card">
            <div class="card-header">Sistem Ayarları</div>
            <div class="card-body">
                <form method="POST">
                <?= csrf_field() ?>
                    <input type="hidden" name="action" value="config">
                    <div class="form-group">
                        <label><input type="checkbox" name="enabled" value="1" <?= (int)($config['enabled'] ?? 0) ? 'checked' : '' ?>> Sistem aktif</label>
                    </div>
                    <div class="form-group">
                        <label>Tetikleyici kanal adı</label>
                        <input type="text" name="trigger_name" value="<?= h($config['triggerName'] ?? 'Özel Oda Oluştur') ?>">
                    </div>
                    <div class="form-group">
                        <label>Oda adı şablonu ({user} = kullanıcı adı)</label>
                        <input type="text" name="default_name" value="<?= h($config['defaultName'] ?? "{user}'in Odası") ?>">
                    </div>
                    <div class="form-group">
                        <label>Varsayılan kişi limiti (0 = sınırsız)</label>
                        <input type="number" name="default_limit" min="0" max="99" value="<?= h($config['defaultLimit'] ?? 0) ?>">
                    </div>
                    <div class="form-group">
                        <label>Kategori ID (boş = tetikleyicinin kategorisi)</label>
                        <input type="text" name="category_id" value="<?= h($config['categoryId'] ?? '') ?>">
                    </div>
                    <div class="form-group">
                        <label>Lobi/panel kanalı ID (DM kapalıysa)</label>
                        <input type="text" name="lobby_id" value="<?= h($config['lobbyChannelId'] ?? '') ?>">
                    </div>
                    <button type="submit" class="btn btn-primary">Kaydet</button>
                </form>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Aktif Odalar (<?= count($rooms) ?>)</div>
            <div class="card-body">
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Sahip</th><th>Oda Adı</th><th>Durum</th><th>Limit</th><th>Açılış</th><th>İşlem</th></tr></thead>
                        <tbody>
                            <?php if (empty($rooms)): ?>
                                <tr><td colspan="6" class="muted">Aktif özel oda yok.</td></tr>
                            <?php else: ?>
                                <?php foreach ($rooms as $room): ?>
                                    <tr>
                                        <td><?= h($room['ownerName']) ?></td>
                                        <td><?= h($room['name']) ?></td>
                                        <td>
                                            <span class="badge badge-<?= $room['locked'] ? 'warning' : 'success' ?>"><?= $room['locked'] ? 'Kilitli' : 'Açık' ?></span>
                                            <?= $room['removeRequested'] ? ' <span class="badge badge-danger">Siliniyor</span>' : '' ?>
                                        </td>
                                        <td><?= $room['userLimit'] ?: 'Sınırsız' ?></td>
                                        <td class="muted"><?= h($room['createdAt']) ?></td>
                                        <td>
                                            <form method="POST" style="display:inline" onsubmit="return confirm('Bu odayı silmek istediğinize emin misiniz?');">
                <?= csrf_field() ?>
                                                <input type="hidden" name="action" value="delete">
                                                <input type="hidden" name="room_id" value="<?= h($room['id']) ?>">
                                                <button type="submit" class="btn btn-sm btn-danger">Sil</button>
                                            </form>
                                        </td>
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
