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
$settings = getSettings();
$prefix = $settings['prefix'] ?? '.';
$success = '';
$error = '';

$matchTypes = [
    'contains' => 'İçerir (metnin herhangi bir yerinde geçerse)',
    'exact' => 'Tam eşleşme (mesajın tamamı aynıysa)',
    'startsWith' => 'İle başlar',
    'endsWith' => 'İle biter',
    'regex' => 'Regex (ileri düzey)',
];

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_csrf();
    $action = $_POST['action'] ?? '';
    try {
        if ($action === 'save_config') {
            saveAutoReplyConfig($guildId, [
                'enabled' => isset($_POST['enabled']) ? 1 : 0,
                'caseSensitive' => isset($_POST['caseSensitive']) ? 1 : 0,
                'ignoreCommands' => isset($_POST['ignoreCommands']) ? 1 : 0,
                'replyAll' => isset($_POST['replyAll']) ? 1 : 0,
                'cooldownSeconds' => (int)($_POST['cooldownSeconds'] ?? 5),
            ]);
            $success = 'Oto cevap ayarları kaydedildi.';
        } elseif ($action === 'save_rule') {
            $id = trim($_POST['id'] ?? '');
            $trigger = trim($_POST['trigger'] ?? '');
            $response = trim($_POST['response'] ?? '');
            $matchType = $_POST['matchType'] ?? 'contains';
            $enabled = isset($_POST['enabled']) ? 1 : 0;
            $priority = (int)($_POST['priority'] ?? 0);
            $channelId = trim($_POST['channelId'] ?? '');

            if ($trigger === '') {
                $error = 'Tetikleyici metin boş olamaz.';
            } elseif (strlen($trigger) > 200) {
                $error = 'Tetikleyici çok uzun (maksimum 200 karakter).';
            } elseif ($response === '') {
                $error = 'Yanıt metni boş olamaz.';
            } elseif (strlen($response) > 1900) {
                $error = 'Yanıt metni çok uzun (maksimum 1900 karakter).';
            } elseif (!array_key_exists($matchType, $matchTypes)) {
                $error = 'Geçersiz eşleşme tipi.';
            } elseif ($channelId !== '' && !preg_match('/^\d{5,30}$/', $channelId)) {
                $error = 'Kanal ID geçersiz (sadece rakam olmalı) veya boş bırakılmalı.';
            } else {
                if ($matchType === 'regex') {
                    $ok = @preg_match('/' . str_replace('/', '\/', $trigger) . '/u', '') !== false;
                    // basit doğrulama: kullanıcı girdisini doğrudan denemek yerine görece güvenli kontrol
                    $ok = @preg_match('~' . $trigger . '~u', '') !== false || @preg_match('/' . $trigger . '/u', '') !== false;
                    if (!$ok) {
                        $error = 'Regex deseni geçersiz görünüyor. Lütfen deseni kontrol edin.';
                    }
                }

                if ($error === '') {
                    if ($id !== '') {
                        $existing = getAutoReplyRuleById($guildId, $id);
                        if (!$existing) {
                            $error = 'Düzenlenecek kural bulunamadı.';
                        } else {
                            $conflict = getAutoReplyRuleByTrigger($guildId, $trigger);
                            if ($conflict && $conflict['id'] !== $id) {
                                $error = 'Bu tetikleyici metinle başka bir kural zaten var.';
                            } else {
                                saveAutoReplyRule($guildId, [
                                    'id' => $id,
                                    'trigger' => $trigger,
                                    'response' => $response,
                                    'matchType' => $matchType,
                                    'enabled' => $enabled,
                                    'priority' => $priority,
                                    'channelId' => $channelId,
                                ]);
                                $success = 'Oto cevap kuralı güncellendi.';
                            }
                        }
                    } else {
                        $conflict = getAutoReplyRuleByTrigger($guildId, $trigger);
                        if ($conflict) {
                            $error = 'Bu tetikleyici metinle zaten bir kural var. Mevcut kuralı düzenleyebilirsiniz.';
                        } else {
                            saveAutoReplyRule($guildId, [
                                'trigger' => $trigger,
                                'response' => $response,
                                'matchType' => $matchType,
                                'enabled' => $enabled,
                                'priority' => $priority,
                                'channelId' => $channelId,
                                'createdBy' => 'Panel',
                            ]);
                            $success = 'Oto cevap kuralı eklendi.';
                        }
                    }
                }
            }
        } elseif ($action === 'toggle_rule') {
            $id = trim($_POST['id'] ?? '');
            $enabled = (int)($_POST['enabled'] ?? 0);
            if ($id === '') {
                $error = 'Kural belirtilmedi.';
            } else {
                toggleAutoReplyRule($guildId, $id, $enabled);
                $success = $enabled ? 'Kural etkinleştirildi.' : 'Kural devre dışı bırakıldı.';
            }
        } elseif ($action === 'delete_rule') {
            $id = trim($_POST['id'] ?? '');
            if ($id === '') {
                $error = 'Silinecek kural belirtilmedi.';
            } else {
                $deleted = deleteAutoReplyRule($guildId, $id);
                $success = $deleted ? 'Oto cevap kuralı silindi.' : 'Kural bulunamadı.';
            }
        }
    } catch (Throwable $e) {
        $error = 'İşlem başarısız: ' . $e->getMessage();
    }
}

$config = getAutoReplyConfig($guildId);
$stats = getAutoReplyStats($guildId);
$rules = getAutoReplyRules($guildId);

$editId = trim($_GET['edit'] ?? '');
$editing = $editId !== '' ? getAutoReplyRuleById($guildId, $editId) : null;
if ($editId !== '' && !$editing) {
    $error = $error ?: 'Düzenlenecek kural bulunamadı.';
}

$q = trim($_GET['q'] ?? '');
$filtered = $rules;
if ($q !== '') {
    $needle = function_exists('mb_strtolower') ? mb_strtolower($q, 'UTF-8') : strtolower($q);
    $filtered = array_values(array_filter($rules, function ($r) use ($needle) {
        $hay = ($r['trigger'] ?? '') . ' ' . ($r['response'] ?? '') . ' ' . ($r['matchType'] ?? '') . ' ' . ($r['channelId'] ?? '');
        $hay = function_exists('mb_strtolower') ? mb_strtolower($hay, 'UTF-8') : strtolower($hay);
        return strpos($hay, $needle) !== false;
    }));
}

$form = [
    'id' => $editing['id'] ?? '',
    'trigger' => $editing['trigger'] ?? ($_POST['trigger'] ?? ''),
    'response' => $editing['response'] ?? ($_POST['response'] ?? ''),
    'matchType' => $editing['matchType'] ?? ($_POST['matchType'] ?? 'contains'),
    'enabled' => isset($editing) ? (int)$editing['enabled'] : (isset($_POST['enabled']) ? 1 : 1),
    'priority' => $editing['priority'] ?? ($_POST['priority'] ?? 0),
    'channelId' => $editing['channelId'] ?? ($_POST['channelId'] ?? ''),
];

$cfgEnabled = (int)($config['enabled'] ?? 0) === 1;
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Oto Cevap</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Oto Cevap Sistemi</h1>
                <p>Belirlediğiniz kelime/metin chate yazıldığında botun otomatik yanıt vermesini sağlayın</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill <?= $cfgEnabled ? 'pill-success' : 'pill-danger' ?>">Sistem <?= $cfgEnabled ? 'Açık' : 'Kapalı' ?></span>
                <span class="pill">🧩 <?= number_format((int)($stats['total'] ?? 0)) ?> kural</span>
                <span class="pill">📈 <?= number_format((int)($stats['uses'] ?? 0)) ?> tetiklenme</span>
            </div>
        </div>

        <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <div class="stats-grid">
            <div class="stat-card accent-blue"><div class="stat-icon">🤖</div><div class="stat-info"><h3><?= $cfgEnabled ? 'Aktif' : 'Pasif' ?></h3><p>Oto Cevap Durumu</p></div></div>
            <div class="stat-card accent-green"><div class="stat-icon">🧩</div><div class="stat-info"><h3><?= number_format((int)($stats['active'] ?? 0)) ?> / <?= number_format((int)($stats['total'] ?? 0)) ?></h3><p>Aktif / Toplam Kural</p></div></div>
            <div class="stat-card accent-gold"><div class="stat-icon">📈</div><div class="stat-info"><h3><?= number_format((int)($stats['uses'] ?? 0)) ?></h3><p>Toplam Tetiklenme</p></div></div>
            <div class="stat-card"><div class="stat-icon">⏱️</div><div class="stat-info"><h3><?= number_format((int)($config['cooldownSeconds'] ?? 5)) ?> sn</h3><p>Kural+Kullanıcı Bekleme</p></div></div>
        </div>

        <div class="eco-grid">
            <div class="card">
                <div class="card-header">Genel Ayarlar</div>
                <div class="card-body">
                    <form method="post">
                <?= csrf_field() ?>
                        <input type="hidden" name="action" value="save_config">
                        <div class="form-group">
                            <label class="checkbox-label"><input type="checkbox" name="enabled" <?= $cfgEnabled ? 'checked' : '' ?>> Oto cevap sistemini etkinleştir</label>
                        </div>
                        <div class="form-group">
                            <label class="checkbox-label"><input type="checkbox" name="ignoreCommands" <?= (int)($config['ignoreCommands'] ?? 1) ? 'checked' : '' ?>> Komut mesajlarını yok say (<?= h($prefix) ?> ile başlayanlar)</label>
                        </div>
                        <div class="form-group">
                            <label class="checkbox-label"><input type="checkbox" name="replyAll" <?= (int)($config['replyAll'] ?? 0) ? 'checked' : '' ?>> Aynı mesaj birden fazla kuralla eşleşirse hepsine yanıt ver (kapalıysa en yüksek öncelikli ilk kural)</label>
                        </div>
                        <div class="form-group">
                            <label class="checkbox-label"><input type="checkbox" name="caseSensitive" <?= (int)($config['caseSensitive'] ?? 0) ? 'checked' : '' ?>> Büyük/küçük harf duyarlı eşleşme</label>
                        </div>
                        <div class="form-group">
                            <label>Bekleme Süresi (saniye)</label>
                            <input type="number" name="cooldownSeconds" min="0" max="3600" value="<?= (int)($config['cooldownSeconds'] ?? 5) ?>">
                            <p class="muted" style="margin-top:8px;font-size:13px;">Aynı kural için aynı kullanıcı/kanalda tekrar yanıt vermeden önce beklenecek süre (spam koruması).</p>
                        </div>
                        <div class="form-actions">
                            <button type="submit" class="btn btn-primary">Ayarları Kaydet</button>
                        </div>
                    </form>
                    <p class="muted" style="margin-top:12px;font-size:13px;">Bu sistem <strong>yalnızca web panelinden</strong> yönetilir; Micup tarafında oto-cevap komutu yoktur. Kurallar bot tarafından anlık okunur (mesaj geldikçe kontrol edilir).</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><?= $editing ? 'Kuralı Düzenle' : 'Yeni Oto Cevap Kuralı Ekle' ?></div>
                <div class="card-body">
                    <form method="post">
                <?= csrf_field() ?>
                        <input type="hidden" name="action" value="save_rule">
                        <input type="hidden" name="id" value="<?= h($form['id']) ?>">
                        <div class="form-group">
                            <label>Tetikleyici Metin</label>
                            <input type="text" name="trigger" value="<?= h((string)$form['trigger']) ?>" maxlength="200" required placeholder="Örn: STA">
                            <p class="muted" style="margin-top:8px;font-size:13px;">Örnek: <code>STA</code> yazıldığında yanıt vermek için tetikleyiciye <code>STA</code>, eşleşme tipine <code>İçerir</code> seçebilirsiniz.</p>
                        </div>
                        <div class="form-group">
                            <label>Yanıt Mesajı</label>
                            <textarea name="response" rows="5" maxlength="1900" required placeholder="Buraya botun göndereceği mesajı yazın..."><?= h((string)$form['response']) ?></textarea>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Eşleşme Tipi</label>
                                <select name="matchType">
                                    <?php foreach ($matchTypes as $val => $label): ?>
                                        <option value="<?= h($val) ?>" <?= $form['matchType'] === $val ? 'selected' : '' ?>><?= h($label) ?></option>
                                    <?php endforeach; ?>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Öncelik</label>
                                <input type="number" name="priority" value="<?= (int)$form['priority'] ?>">
                                <p class="muted" style="margin-top:6px;font-size:12.5px;">Yüksek değer önce değerlendirilir.</p>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Kanal ID (opsiyonel)</label>
                                <input type="text" name="channelId" value="<?= h((string)$form['channelId']) ?>" placeholder="Boş = tüm kanallar">
                            </div>
                            <div class="form-group">
                                <label>Durum</label>
                                <label class="checkbox-label" style="margin-top:10px;"><input type="checkbox" name="enabled" <?= (int)$form['enabled'] ? 'checked' : '' ?>> Kural aktif</label>
                            </div>
                        </div>
                        <div class="form-actions" style="display:flex;gap:10px;flex-wrap:wrap;">
                            <button type="submit" class="btn btn-primary"><?= $editing ? 'Kuralı Güncelle' : 'Kuralı Ekle' ?></button>
                            <?php if ($editing): ?><a href="autoreply.php" class="btn">İptal</a><?php endif; ?>
                        </div>
                    </form>

                    <div style="margin-top:18px;">
                        <p class="muted" style="font-size:13px;margin-bottom:8px;"><strong>Kullanılabilir yer tutucular:</strong></p>
                        <ul class="info-list">
                            <li><span><code>{user}</code></span><span>Kullanıcıyı etiketler</span></li>
                            <li><span><code>{username}</code></span><span>Kullanıcı adını yazar</span></li>
                            <li><span><code>{guild}</code></span><span>Sunucu adını yazar</span></li>
                            <li><span><code>{prefix}</code></span><span>Sunucu prefix'ini yazar</span></li>
                            <li><span><code>{trigger}</code></span><span>Eşleşen tetikleyiciyi yazar</span></li>
                            <li><span><code>{message}</code></span><span>Kullanıcının mesaj içeriğini yazar</span></li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <span>Oto Cevap Kuralları (<?= number_format(count($filtered)) ?><?= $q !== '' ? ' / ' . number_format(count($rules)) : '' ?>)</span>
                <form method="get" class="inline-filter" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <input type="text" name="q" value="<?= h($q) ?>" placeholder="Tetikleyici, yanıt veya kanal ara..." style="min-width:240px;padding:9px 12px;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;color:var(--text);">
                    <button type="submit" class="btn btn-sm btn-primary">Ara</button>
                    <?php if ($q !== ''): ?><a href="autoreply.php" class="btn btn-sm">Temizle</a><?php endif; ?>
                </form>
            </div>
            <div class="card-body">
                <table class="table">
                    <thead>
                        <tr>
                            <th>Durum</th>
                            <th>Tetikleyici</th>
                            <th>Eşleşme</th>
                            <th>Yanıt</th>
                            <th>Öncelik</th>
                            <th>Kanal</th>
                            <th>Kullanım</th>
                            <th>İşlem</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (empty($filtered)): ?>
                            <tr><td colspan="8" class="muted"><?= $q !== '' ? 'Aramanızla eşleşen kural bulunamadı.' : 'Henüz oto cevap kuralı yok. Yukarıdan ilk kuralınızı ekleyin (örn. tetikleyici: STA, eşleşme: İçerir).' ?></td></tr>
                        <?php else: ?>
                            <?php foreach ($filtered as $rule): ?>
                                <?php
                                    $resp = (string)($rule['response'] ?? '');
                                    $short = function_exists('mb_strlen') && function_exists('mb_substr')
                                        ? (mb_strlen($resp, 'UTF-8') > 120 ? mb_substr($resp, 0, 120, 'UTF-8') . '…' : $resp)
                                        : (strlen($resp) > 120 ? substr($resp, 0, 120) . '…' : $resp);
                                    $isOn = (int)($rule['enabled'] ?? 0) === 1;
                                    $mt = $matchTypes[$rule['matchType']] ?? ($rule['matchType'] ?? 'contains');
                                ?>
                                <tr>
                                    <td><span class="pill <?= $isOn ? 'pill-success' : 'pill-danger' ?>"><?= $isOn ? 'Aktif' : 'Pasif' ?></span></td>
                                    <td><code><?= h((string)$rule['trigger']) ?></code></td>
                                    <td class="muted" style="font-size:13px;"><?= h((string)$mt) ?></td>
                                    <td style="max-width:360px;">
                                        <div style="white-space:pre-wrap;word-break:break-word;font-size:13.5px;"><?= h($short) ?></div>
                                        <?php if ($short !== $resp): ?>
                                            <details style="margin-top:6px;">
                                                <summary style="cursor:pointer;color:var(--primary-hover);font-size:12.5px;">Tam yanıtı göster</summary>
                                                <div style="margin-top:8px;white-space:pre-wrap;word-break:break-word;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;padding:10px;font-size:13px;"><?= h($resp) ?></div>
                                            </details>
                                        <?php endif; ?>
                                    </td>
                                    <td><?= number_format((int)($rule['priority'] ?? 0)) ?></td>
                                    <td><?= !empty($rule['channelId']) ? '<code>' . h((string)$rule['channelId']) . '</code>' : '<span class="muted">Tümü</span>' ?></td>
                                    <td><strong><?= number_format((int)($rule['uses'] ?? 0)) ?></strong></td>
                                    <td class="actions-cell">
                                        <a href="autoreply.php?edit=<?= urlencode($rule['id']) ?>" class="btn btn-sm">Düzenle</a>
                                        <form method="post" style="display:inline">
                <?= csrf_field() ?>
                                            <input type="hidden" name="action" value="toggle_rule">
                                            <input type="hidden" name="id" value="<?= h($rule['id']) ?>">
                                            <input type="hidden" name="enabled" value="<?= $isOn ? '0' : '1' ?>">
                                            <button type="submit" class="btn btn-sm"><?= $isOn ? 'Kapat' : 'Aç' ?></button>
                                        </form>
                                        <form method="post" style="display:inline" onsubmit="return confirm('Bu oto cevap kuralını silmek istediğinize emin misiniz?');">
                <?= csrf_field() ?>
                                            <input type="hidden" name="action" value="delete_rule">
                                            <input type="hidden" name="id" value="<?= h($rule['id']) ?>">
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

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
