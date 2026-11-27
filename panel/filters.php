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
$success = '';
$error = '';

function decodeJsonList($s): array {
    if (is_array($s)) return $s;
    $v = json_decode((string)$s, true);
    return is_array($v) ? $v : [];
}
function encodeJsonList(array $arr): string {
    $arr = array_values(array_filter(array_map('trim', $arr), fn($x) => $x !== ''));
    return json_encode($arr, JSON_UNESCAPED_UNICODE);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_csrf();
    try {
        $bannedRaw = str_replace(["\r\n", "\r"], "\n", (string)($_POST['bannedWords'] ?? ''));
        $whitelistRaw = str_replace(["\r\n", "\r"], "\n", (string)($_POST['whitelist'] ?? ''));
        $mediaRaw = str_replace(["\r\n", "\r"], "\n", (string)($_POST['mediaChannels'] ?? ''));

        $banned = array_filter(array_map('trim', explode("\n", $bannedRaw)));
        $whitelist = array_filter(array_map('trim', explode("\n", $whitelistRaw)));
        $media = array_filter(array_map('trim', explode("\n", $mediaRaw)));

        $action = $_POST['action'] ?? 'delete';
        if (!in_array($action, ['delete','warn','mute'], true)) $action = 'delete';

        $data = [
            'badWordEnabled' => isset($_POST['badWordEnabled']) ? 1 : 0,
            'adEnabled' => isset($_POST['adEnabled']) ? 1 : 0,
            'capsEnabled' => isset($_POST['capsEnabled']) ? 1 : 0,
            'bannedWords' => encodeJsonList($banned),
            'whitelist' => encodeJsonList($whitelist),
            'action' => $action,
            'mediaChannels' => encodeJsonList($media),
        ];
        saveFilterConfig($guildId, $data);
        $success = 'Mesaj filtresi ayarları kaydedildi.';
    } catch (Throwable $e) {
        $error = 'Kaydetme hatası: ' . $e->getMessage();
    }
}

$cfg = getFilterConfig($guildId);
$bannedWords = decodeJsonList($cfg['bannedWords'] ?? '[]');
$whitelist = decodeJsonList($cfg['whitelist'] ?? '[]');
$mediaChannels = decodeJsonList($cfg['mediaChannels'] ?? '[]');
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Mesaj Filtreleri</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Mesaj Filtreleri</h1>
                <p>Küfür, reklam, caps, yasaklı kelime ve medya-only kanal kontrollerini yönetin</p>
            </div>
            <div class="eco-header-badges">
                <?php $any = !empty($cfg['badWordEnabled']) || !empty($cfg['adEnabled']) || !empty($cfg['capsEnabled']) || count($mediaChannels)>0; ?>
                <span class="pill <?= $any ? 'pill-success' : 'pill-danger' ?>">Filtreler <?= $any ? 'Aktif' : 'Pasif' ?></span>
                <a href="systems.php" class="btn btn-sm">← Sistemler</a>
            </div>
        </div>

        <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <form method="post" class="card">
                <?= csrf_field() ?>
            <div class="card-header">Filtre Ayarları</div>
            <div class="card-body">
                <div class="grid-2">
                    <div>
                        <div class="form-section-title">Temel Filtreler</div>
                        <div class="switch-row">
                            <div>
                                <div class="label">Küfür filtresi</div>
                                <div class="desc">Yaygın küfür ve uygunsuz kelimeleri algılar.</div>
                            </div>
                            <label class="switch"><input type="checkbox" name="badWordEnabled" <?= !empty($cfg['badWordEnabled']) ? 'checked' : '' ?>><span class="slider"></span></label>
                        </div>
                        <div class="switch-row">
                            <div>
                                <div class="label">Reklam filtresi</div>
                                <div class="desc">Micup davet linkleri ve reklam içeriklerini engeller.</div>
                            </div>
                            <label class="switch"><input type="checkbox" name="adEnabled" <?= !empty($cfg['adEnabled']) ? 'checked' : '' ?>><span class="slider"></span></label>
                        </div>
                        <div class="switch-row">
                            <div>
                                <div class="label">Caps (büyük harf) filtresi</div>
                                <div class="desc">Aşırı büyük harf kullanımını tespit eder.</div>
                            </div>
                            <label class="switch"><input type="checkbox" name="capsEnabled" <?= !empty($cfg['capsEnabled']) ? 'checked' : '' ?>><span class="slider"></span></label>
                        </div>

                        <div class="form-group" style="margin-top:14px;">
                            <label>İhlal Aksiyonu</label>
                            <select name="action">
                                <option value="delete" <?= ($cfg['action'] ?? 'delete') === 'delete' ? 'selected' : '' ?>>Mesajı sil (delete)</option>
                                <option value="warn" <?= ($cfg['action'] ?? '') === 'warn' ? 'selected' : '' ?>>Uyarı ver (warn)</option>
                                <option value="mute" <?= ($cfg['action'] ?? '') === 'mute' ? 'selected' : '' ?>>Sustur (mute)</option>
                            </select>
                            <div class="field-hint">Filtre ihlalinde uygulanacak varsayılan işlem.</div>
                        </div>
                    </div>

                    <div>
                        <div class="form-section-title">Medya Kanalları</div>
                        <div class="notice" style="margin-bottom:12px;">
                            Medya kanallarında yalnızca görsel/video/ek/dosya veya bağlantı içeren mesajlara izin verilir (sadece düz metin silinir).
                        </div>
                        <div class="form-group">
                            <label>Medya-Only Kanal ID'leri (her satıra bir ID)</label>
                            <textarea name="mediaChannels" rows="8" placeholder="123456789012345678&#10;234567890123456789"><?= h(implode("\n", $mediaChannels)) ?></textarea>
                            <div class="field-hint">Örnek: görsel paylaşım kanalları. Boş bırakılırsa medya-only kısıtlaması uygulanmaz.</div>
                        </div>
                    </div>
                </div>

                <div class="divider"></div>
                <div class="form-section-title">Kelime Listeleri</div>
                <div class="form-grid-2">
                    <div class="form-group">
                        <label>Yasaklı Kelimeler (her satıra bir kelime)</label>
                        <textarea name="bannedWords" rows="10" placeholder="örnek-kelime"><?= h(implode("\n", $bannedWords)) ?></textarea>
                        <div class="field-hint">Küfür filtresi açıkken bu kelimeler de engellenir.</div>
                    </div>
                    <div class="form-group">
                        <label>Beyaz Liste / İstisnalar (her satıra bir değer)</label>
                        <textarea name="whitelist" rows="10" placeholder="güvenli-kelime veya istisna"><?= h(implode("\n", $whitelist)) ?></textarea>
                        <div class="field-hint">Filtrelerden muaf tutulacak kelime/değerler için kullanılabilir.</div>
                    </div>
                </div>

                <div class="form-actions">
                    <button type="submit" class="btn btn-primary">Filtreleri Kaydet</button>
                    <a href="systems.php" class="btn">Geri Dön</a>
                </div>
            </div>
        </form>

        <div class="card">
            <div class="card-header">Micup Komutları</div>
            <div class="card-body">
                <ul class="info-list">
                    <li><span>Küfür / Reklam / Caps</span><code>.filter küfür on|off</code>, <code>.filter reklam on|off</code>, <code>.filter caps on|off</code></li>
                    <li><span>İhlal aksiyonu</span><code>.filter action delete|warn|mute</code></li>
                    <li><span>Yasaklı kelime yönetimi</span><code>.filter kelime-ekle &lt;kelime&gt;</code>, <code>.filter kelime-sil &lt;kelime&gt;</code>, <code>.filter liste</code></li>
                    <li><span>Medya kanalı</span><code>.filter medya #kanal</code>, <code>.filter medya-sil #kanal</code></li>
                </ul>
            </div>
        </div>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
