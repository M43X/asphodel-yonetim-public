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
    try {
        if ($action === 'add') {
            $channelId = trim($_POST['channelId'] ?? '');
            $messageId = trim($_POST['messageId'] ?? '');
            $emoji = trim($_POST['emoji'] ?? '');
            $roleId = trim($_POST['roleId'] ?? '');
            $mode = $_POST['mode'] ?? 'toggle';
            $emojiNorm = preg_match('/^<a?:\w+:([0-9]+)>$/', $emoji, $m) ? $m[1] : $emoji;
            if ($channelId === '' || $messageId === '' || $emojiNorm === '' || $roleId === '') {
                $error = 'Kanal ID, Mesaj ID, Emoji ve Rol ID zorunludur.';
            } elseif (!in_array($mode, ['toggle','add','remove'], true)) {
                $error = 'Geçersiz mod.';
            } else {
                saveReactionRole($guildId, [
                    'channelId' => $channelId, 'messageId' => $messageId,
                    'emoji' => $emojiNorm, 'roleId' => $roleId, 'mode' => $mode, 'createdBy' => 'Panel'
                ]);
                $success = 'Tepki rol kuralı kaydedildi. (Not: Mesaja emoji tepkisi bot tarafından eklenmelidir; Micup komutu `.tepki-rol ekle` bunu otomatik yapar.)';
            }
        } elseif ($action === 'delete') {
            $id = trim($_POST['id'] ?? '');
            if ($id !== '') { deleteReactionRole($guildId, $id); $success = 'Kural silindi.'; }
        }
    } catch (Throwable $e) { $error = 'İşlem başarısız: ' . $e->getMessage(); }
}

$rules = getReactionRoles($guildId);
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Tepki Rol</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>
<div class="container">
    <div class="page-header eco-header">
        <div>
            <h1>Tepki Rol (Reaction Roles)</h1>
            <p>Mesajlara emoji tepkisi verildiğinde rol alma/bırakma kurallarını yönetin</p>
        </div>
        <div class="eco-header-badges"><span class="pill">🎭 <?= count($rules) ?> kural</span></div>
    </div>

    <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

    <div class="grid-2">
        <div class="card">
            <div class="card-header">Yeni Kural Ekle</div>
            <div class="card-body">
                <form method="post">
                <?= csrf_field() ?>
                    <input type="hidden" name="action" value="add">
                    <div class="form-group"><label>Kanal ID</label><input type="text" name="channelId" required placeholder="Mesajın bulunduğu kanal ID"></div>
                    <div class="form-group"><label>Mesaj ID</label><input type="text" name="messageId" required placeholder="Hedef mesaj ID"></div>
                    <div class="form-group"><label>Emoji</label><input type="text" name="emoji" required placeholder="Örn: ⭐ veya özel emoji ID / <:ad:id>"><p class="muted" style="font-size:12.5px;margin-top:6px;">Unicode emoji veya özel emoji girin. Özel emoji için tam formatı da yapıştırabilirsiniz.</p></div>
                    <div class="form-group"><label>Rol ID</label><input type="text" name="roleId" required placeholder="Verilecek/alınacak rol ID"></div>
                    <div class="form-group"><label>Mod</label>
                        <select name="mode">
                            <option value="toggle">Toggle (ekle/kaldır)</option>
                            <option value="add">Sadece ekle (tepki eklenince)</option>
                            <option value="remove">Sadece kaldır (tepki eklenince)</option>
                        </select>
                    </div>
                    <div class="notice" style="margin-bottom:12px;">En sorunsuz kurulum için Micup'da <code>.tepki-rol ekle &lt;mesajID&gt; &lt;emoji&gt; @rol [mod] [#kanal]</code> komutunu kullanın; bot emoji tepkisini mesaja otomatik ekler.</div>
                    <div class="form-actions"><button class="btn btn-primary" type="submit">Kuralı Kaydet</button></div>
                </form>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Nasıl Çalışır?</div>
            <div class="card-body">
                <ul class="muted" style="line-height:1.7;padding-left:18px;">
                    <li>Kullanıcı belirtilen mesaja emoji tepkisi verdiğinde bot rol verir/alır.</li>
                    <li><strong>Toggle:</strong> tepki eklenince rol yoksa verir, varsa alır; tepki kaldırılınca tersi.</li>
                    <li><strong>Add:</strong> tepki eklenince rol verir.</li>
                    <li><strong>Remove:</strong> tepki eklenince rol kaldırır.</li>
                    <li>Botun rolü, yönetilen rolden daha yukarıda olmalıdır.</li>
                    <li>Bot intents: <code>GuildMessageReactions</code> aktif olmalıdır (eklendi).</li>
                </ul>
            </div>
        </div>
    </div>

    <div class="card" style="margin-top:20px;">
        <div class="card-header">Kayıtlı Kurallar</div>
        <div class="card-body">
            <div class="table-wrap">
                <table class="table">
                    <thead><tr><th>Mesaj</th><th>Kanal</th><th>Emoji</th><th>Rol ID</th><th>Mod</th><th>Oluşturan</th><th>İşlem</th></tr></thead>
                    <tbody>
                    <?php if (empty($rules)): ?>
                        <tr><td colspan="7" class="muted">Henüz kural yok.</td></tr>
                    <?php else: foreach ($rules as $r): ?>
                        <tr>
                            <td><code><?= h($r['messageId']) ?></code></td>
                            <td><code><?= h($r['channelId']) ?></code></td>
                            <td><?= h($r['emoji']) ?></td>
                            <td><code><?= h($r['roleId']) ?></code></td>
                            <td><span class="badge badge-info"><?= h($r['mode']) ?></span></td>
                            <td class="muted"><?= h($r['createdBy'] ?? '') ?></td>
                            <td>
                                <form method="post" onsubmit="return confirm('Bu kural silinsin mi?');" style="display:inline;">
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
