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

$all = getAllCommands();
// benzersiz komut isimleri (alias'lar commands/index'te ayrı anahtar ama panel katalog tekil; ayar command.name bazlı)
$names = [];
foreach ($all as $c) { $names[$c['name']] = $c; }
ksort($names);

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_csrf();
    try {
        // Yalnızca formda görünen komutları güncelle: filtrelenen/gizlenen komutlar
        // checkbox gönderilmediği için yanlışlıkla kapatılmasın.
        $visible = $_POST['visible'] ?? array_keys($names);
        if (!is_array($visible)) $visible = array_keys($names);
        $settings = [];
        foreach ($visible as $name) {
            if (!array_key_exists($name, $names)) continue;
            // checkbox gönderilmezse kapalı kabul edilir
            $settings[$name] = isset($_POST['cmd'][$name]) ? true : false;
        }
        // "Tümünü aç/kapat" hızlı aksiyonları filtreye bakılmadan tüm komutlara uygulanır
        if (isset($_POST['enable_all'])) {
            foreach (array_keys($names) as $name) $settings[$name] = true;
        }
        if (isset($_POST['disable_all'])) {
            foreach (array_keys($names) as $name) $settings[$name] = false;
        }
        setManyCommandSettings($guildId, $settings);
        $success = 'Komut ayarları kaydedildi.';
    } catch (Throwable $e) { $error = 'Kaydedilemedi: ' . $e->getMessage(); }
}

$current = getCommandSettings($guildId);
$q = trim($_GET['q'] ?? '');
$cat = trim($_GET['cat'] ?? '');

$filtered = array_filter($names, function($c, $name) use ($q, $cat, $current) {
    if ($cat !== '' && ($c['category'] ?? '') !== $cat) return false;
    if ($q === '') return true;
    $hay = $name . ' ' . ($c['description'] ?? '') . ' ' . ($c['category'] ?? '') . ' ' . ($c['roleCategory'] ?? '');
    $needle = function_exists('mb_strtolower') ? mb_strtolower($q, 'UTF-8') : strtolower($q);
    $hay = function_exists('mb_strtolower') ? mb_strtolower($hay, 'UTF-8') : strtolower($hay);
    return strpos($hay, $needle) !== false;
}, ARRAY_FILTER_USE_BOTH);

$categories = array_values(array_unique(array_map(fn($c)=>$c['category'],$names)));
sort($categories);

$enabledCount = 0; $disabledCount = 0;
foreach (array_keys($names) as $n) { if (($current[$n] ?? 1)) $enabledCount++; else $disabledCount++; }
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Komut Ayarları</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>
<div class="container">
    <div class="page-header eco-header">
        <div>
            <h1>Komut Ayarları</h1>
            <p>Komutları sunucu bazında açın veya kapatın (panelden yönetim)</p>
        </div>
        <div class="eco-header-badges">
            <span class="pill pill-success">Açık: <?= $enabledCount ?></span>
            <span class="pill pill-danger">Kapalı: <?= $disabledCount ?></span>
        </div>
    </div>

    <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
    <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

    <div class="card">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <span>Komut Listesi (<?= count($filtered) ?> / <?= count($names) ?>)</span>
            <form method="get" class="inline-filter" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <input type="text" name="q" class="search-input" value="<?= h($q) ?>" placeholder="Komut ara...">
                <select name="cat" onchange="this.form.submit()" style="padding:9px 12px;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;color:var(--text);">
                    <option value="">Tüm kategoriler</option>
                    <?php foreach ($categories as $c): ?><option value="<?= h($c) ?>" <?= $cat===$c?'selected':'' ?>><?= h($c) ?></option><?php endforeach; ?>
                </select>
                <button type="submit" class="btn btn-sm btn-primary">Filtrele</button>
                <?php if ($q!==''||$cat!==''): ?><a href="commandsettings.php" class="btn btn-sm">Temizle</a><?php endif; ?>
            </form>
        </div>
        <div class="card-body">
            <div class="notice" style="margin-bottom:14px;">Kapatılan komutlar bot tarafından sessizce yok sayılır (alias'lar dahil komut adı bazında kontrol edilir). Kayıtlı olmayan komutlar varsayılan olarak <strong>açıktır</strong>. Ayarlar veritabanına yazılır ve bot yeniden başlatılmadan geçerli olur.</div>
            <form method="post">
                <?= csrf_field() ?>
                <?php foreach (array_keys($filtered) as $visibleName): ?>
                    <input type="hidden" name="visible[]" value="<?= h($visibleName) ?>">
                <?php endforeach; ?>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                    <button class="btn btn-sm btn-secondary" type="submit" name="enable_all" value="1" onclick="return confirm('Tüm komutlar açık olarak kaydedilsin mi?');">Tümünü Aç</button>
                    <button class="btn btn-sm btn-danger" type="submit" name="disable_all" value="1" onclick="return confirm('Tüm komutlar kapatılsın mı? (Dikkat: yönetim komutları dahil)');">Tümünü Kapat</button>
                    <button class="btn btn-sm btn-primary" type="submit">Değişiklikleri Kaydet</button>
                </div>
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Durum</th><th>Komut</th><th>Açıklama</th><th>Kategori</th><th>Yetki</th></tr></thead>
                        <tbody>
                        <?php if (empty($filtered)): ?>
                            <tr><td colspan="5" class="muted">Eşleşen komut yok.</td></tr>
                        <?php else: foreach ($filtered as $name => $c): $on = ($current[$name] ?? 1) ? true : false; ?>
                            <tr>
                                <td>
                                    <label class="checkbox-label" style="margin:0;">
                                        <input type="checkbox" name="cmd[<?= h($name) ?>]" <?= $on ? 'checked' : '' ?>>
                                        <span class="badge <?= $on ? 'badge-success' : 'badge-danger' ?>"><?= $on ? 'Açık' : 'Kapalı' ?></span>
                                    </label>
                                </td>
                                <td><code>.<?= h($name) ?></code></td>
                                <td><?= h($c['description'] ?? '') ?></td>
                                <td><span class="badge badge-info"><?= h($c['category'] ?? '') ?></span></td>
                                <td><span class="badge badge-warning"><?= h($c['roleCategory'] ?? '') ?></span></td>
                            </tr>
                        <?php endforeach; endif; ?>
                        </tbody>
                    </table>
                </div>
                <div class="form-actions" style="margin-top:14px;"><button class="btn btn-primary" type="submit">Değişiklikleri Kaydet</button></div>
            </form>
        </div>
    </div>
</div>
<?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
