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
    $roleId = trim((string)($_POST['role_id'] ?? ''));
    $roleName = trim((string)($_POST['role_name'] ?? ''));
    $category = in_array($_POST['category'] ?? '', ['KURUCU', 'YONETIM', 'YT', 'USER'], true) ? $_POST['category'] : 'USER';

    if (empty($roleId) || empty($roleName)) {
        $error = 'Rol ID ve isim gereklidir.';
    } else {
        try {
            $stmt = $pdo->prepare("INSERT INTO BotRole (id, guildId, roleId, roleName, category) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(roleId) DO UPDATE SET guildId=excluded.guildId, roleName=excluded.roleName, category=excluded.category");
            $stmt->execute([uniqid('role_'), $guildId, $roleId, $roleName, $category]);
            $message = 'Rol kaydedildi.';
        } catch (Exception $e) {
            $error = 'Kaydetme hatası: ' . $e->getMessage();
        }
    }
}

$roles = getBotRoles();
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Roller</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header">
            <h1>Rol Yönetimi</h1>
            <p>Bot yetki kategorileri (KURUCU &gt; YONETIM &gt; YT &gt; USER)</p>
        </div>

        <?php if ($message): ?><div class="alert alert-success"><?= h($message) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-error"><?= h($error) ?></div><?php endif; ?>

        <div class="card">
            <div class="card-header">Rol Ekle / Düzenle</div>
            <div class="card-body">
                <form method="POST">
                <?= csrf_field() ?>
                    <div class="form-group"><label>Rol ID</label><input type="text" name="role_id" required></div>
                    <div class="form-group"><label>Rol İsmi</label><input type="text" name="role_name" required></div>
                    <div class="form-group">
                        <label>Kategori</label>
                        <select name="category">
                            <option value="KURUCU">KURUCU</option>
                            <option value="YONETIM">YONETIM</option>
                            <option value="YT">YT</option>
                            <option value="USER">USER</option>
                        </select>
                    </div>
                    <button type="submit" class="btn btn-primary">Kaydet</button>
                </form>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Kayıtlı Roller</div>
            <div class="card-body">
                <table class="table">
                    <thead><tr><th>Rol ID</th><th>Rol İsmi</th><th>Kategori</th></tr></thead>
                    <tbody>
                        <?php foreach ($roles as $role): ?>
                            <tr>
                                <td><?= h($role['roleId']) ?></td>
                                <td><?= h($role['roleName']) ?></td>
                                <td><span class="badge badge-warning"><?= h($role['category']) ?></span></td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
