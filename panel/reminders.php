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
    $action = $_POST['action'] ?? '';
    if ($action === 'delete') {
        $id = trim($_POST['id'] ?? '');
        if ($id !== '') { deleteReminder($id); $success = 'Hatırlatıcı silindi.'; }
    }
}

$pendingOnly = isset($_GET['pending']) ? true : false;
$reminders = getReminders($guildId, $pendingOnly, 150);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Hatırlatıcılar</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>
<div class="container">
    <div class="page-header eco-header">
        <div>
            <h1>Hatırlatıcılar</h1>
            <p>Kullanıcıların oluşturduğu hatırlatıcıları görüntüleyin ve yönetin</p>
        </div>
        <div class="eco-header-badges">
            <span class="pill">⏰ <?= count($reminders) ?> kayıt</span>
            <a class="btn btn-sm <?= $pendingOnly ? 'btn-primary' : 'btn-secondary' ?>" href="?pending=1">Bekleyenler</a>
            <a class="btn btn-sm <?= !$pendingOnly ? 'btn-primary' : 'btn-secondary' ?>" href="reminders.php">Tümü</a>
        </div>
    </div>

    <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

    <div class="card">
        <div class="card-header">Hatırlatıcı Listesi</div>
        <div class="card-body">
            <div class="notice" style="margin-bottom:14px;">Hatırlatıcılar Micup üzerinden <code>.hatırlat &lt;süre&gt; &lt;mesaj&gt;</code> komutuyla oluşturulur. Bot her 30 saniyede bir zamanı gelen hatırlatıcıları teslim eder.</div>
            <div class="table-wrap">
                <table class="table">
                    <thead><tr><th>ID</th><th>Kullanıcı</th><th>İçerik</th><th>Hedef</th><th>Hatırlatma Zamanı</th><th>Durum</th><th>İşlem</th></tr></thead>
                    <tbody>
                    <?php if (empty($reminders)): ?>
                        <tr><td colspan="7" class="muted">Kayıt bulunamadı.</td></tr>
                    <?php else: foreach ($reminders as $r): ?>
                        <tr>
                            <td><code><?= h(substr((string)$r['id'], 0, 8)) ?></code></td>
                            <td><?= h(($r['userName'] ?? '') . ' (' . ($r['userId'] ?? '') . ')') ?></td>
                            <td><?= h(mb_strlen((string)($r['content'] ?? ''), 'UTF-8') > 100 ? mb_substr((string)$r['content'], 0, 100, 'UTF-8') . '…' : (string)($r['content'] ?? '')) ?></td>
                            <td><?= !empty($r['dm']) ? '<span class="badge badge-info">DM</span>' : '<span class="badge">Kanal</span>' ?></td>
                            <td class="muted"><?= h($r['remindAt'] ?? '') ?></td>
                            <td><?= !empty($r['delivered']) ? '<span class="badge badge-success">Teslim edildi</span>' : '<span class="badge badge-warning">Bekliyor</span>' ?></td>
                            <td>
                                <form method="post" onsubmit="return confirm('Hatırlatıcı silinsin mi?');" style="display:inline;">
                <?= csrf_field() ?>
                                    <input type="hidden" name="action" value="delete">
                                    <input type="hidden" name="id" value="<?= h($r['id']) ?>">
                                    <button class="btn btn-sm btn-danger" type="submit">Sil</button>
                                </form>
                            </td>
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
