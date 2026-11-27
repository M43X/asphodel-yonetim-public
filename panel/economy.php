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
$success = '';
$error = '';

// uuid4() panel/includes/db.php içinde tanımlı.

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_csrf();
    $action = $_POST['action'] ?? '';
    $now = gmdate('c');

    try {
        if ($action === 'save_config') {
            $fields = [
                'currencyName'   => substr(trim($_POST['currencyName'] ?? 'coin'), 0, 20) ?: 'coin',
                'dailyReward'    => max(0, (int)($_POST['dailyReward'] ?? 100)),
                'dailyCooldown'  => max(0, (int)($_POST['dailyCooldown'] ?? 86400)),
                'workMin'        => max(0, (int)($_POST['workMin'] ?? 15)),
                'workMax'        => max(0, (int)($_POST['workMax'] ?? 40)),
                'workCooldown'   => max(0, (int)($_POST['workCooldown'] ?? 1800)),
                'coinflipMaxBet' => max(1, (int)($_POST['coinflipMaxBet'] ?? 1000)),
                'slotMaxBet'     => max(1, (int)($_POST['slotMaxBet'] ?? 1000)),
                'rouletteMaxBet' => max(1, (int)($_POST['rouletteMaxBet'] ?? 1000)),
                'diceMaxBet'     => max(1, (int)($_POST['diceMaxBet'] ?? 1000)),
                'houseEdge'      => max(0, min(50, (int)($_POST['houseEdge'] ?? 5))),
                'gamesEnabled'   => isset($_POST['gamesEnabled']) ? 1 : 0,
            ];
            $exists = $pdo->prepare("SELECT id FROM EconomyConfig WHERE guildId = ?");
            $exists->execute([$guildId]);
            $id = $exists->fetchColumn();
            if ($id) {
                $stmt = $pdo->prepare("UPDATE EconomyConfig SET currencyName=?, dailyReward=?, dailyCooldown=?, workMin=?, workMax=?, workCooldown=?, coinflipMaxBet=?, slotMaxBet=?, rouletteMaxBet=?, diceMaxBet=?, houseEdge=?, gamesEnabled=?, updatedAt=? WHERE guildId=?");
                $stmt->execute([$fields['currencyName'], $fields['dailyReward'], $fields['dailyCooldown'], $fields['workMin'], $fields['workMax'], $fields['workCooldown'], $fields['coinflipMaxBet'], $fields['slotMaxBet'], $fields['rouletteMaxBet'], $fields['diceMaxBet'], $fields['houseEdge'], $fields['gamesEnabled'], $now, $guildId]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO EconomyConfig (id, guildId, currencyName, dailyReward, dailyCooldown, workMin, workMax, workCooldown, coinflipMaxBet, slotMaxBet, rouletteMaxBet, diceMaxBet, houseEdge, gamesEnabled, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
                $stmt->execute([uuid4(), $guildId, $fields['currencyName'], $fields['dailyReward'], $fields['dailyCooldown'], $fields['workMin'], $fields['workMax'], $fields['workCooldown'], $fields['coinflipMaxBet'], $fields['slotMaxBet'], $fields['rouletteMaxBet'], $fields['diceMaxBet'], $fields['houseEdge'], $fields['gamesEnabled'], $now]);
            }
            $success = 'Ekonomi ayarları kaydedildi.';
        } elseif ($action === 'adjust_balance') {
            $userId = trim($_POST['userId'] ?? '');
            $amount = (int)($_POST['amount'] ?? 0);
            $reason = trim($_POST['reason'] ?? 'Panel düzenlemesi');
            $mode = ($_POST['mode'] ?? 'add') === 'set' ? 'set' : 'add';
            if ($userId === '' || $amount === 0 && $mode !== 'set') {
                $error = 'Geçerli bir kullanıcı ve miktar girin.';
            } else {
                $stmt = $pdo->prepare("SELECT id, userName, balance FROM Economy WHERE guildId = ? AND userId = ?");
                $stmt->execute([$guildId, $userId]);
                $wallet = $stmt->fetch();
                if (!$wallet) {
                    $error = 'Bu kullanıcı için cüzdan bulunamadı (önce botta bir işlem yapmış olmalı).';
                } else {
                    $before = (int)$wallet['balance'];
                    $delta = $mode === 'set' ? ($amount - $before) : $amount;
                    $after = $before + $delta;
                    $stmt = $pdo->prepare("UPDATE Economy SET balance = ?, totalEarned = totalEarned + ?, totalSpent = totalSpent + ?, updatedAt = ? WHERE id = ?");
                    $stmt->execute([$after, $delta > 0 ? $delta : 0, $delta < 0 ? abs($delta) : 0, $now, $wallet['id']]);
                    $stmt = $pdo->prepare("INSERT INTO EconomyLog (id, guildId, userId, userName, type, amount, balanceAfter, detail, createdAt) VALUES (?,?,?,?,?,?,?,?,?)");
                    $stmt->execute([uuid4(), $guildId, $userId, $wallet['userName'], 'panel', $delta, $after, $reason, $now]);
                    $success = 'Bakiye güncellendi: ' . $wallet['userName'] . ' → ' . number_format($after);
                }
            }
        } elseif ($action === 'shop_add') {
            $name = substr(trim($_POST['name'] ?? ''), 0, 60);
            $price = max(1, (int)($_POST['price'] ?? 0));
            $desc = substr(trim($_POST['description'] ?? ''), 0, 200);
            $roleId = trim($_POST['roleId'] ?? '') ?: null;
            $emoji = trim($_POST['emoji'] ?? '') ?: null;
            if ($name === '') {
                $error = 'Ürün adı gerekli.';
            } else {
                $stmt = $pdo->prepare("INSERT INTO ShopItem (id, guildId, name, description, price, roleId, emoji, active, createdAt) VALUES (?,?,?,?,?,?,?,?,?)");
                $stmt->execute([uuid4(), $guildId, $name, $desc !== '' ? $desc : null, $price, $roleId, $emoji, 1, $now]);
                $success = 'Ürün eklendi: ' . $name;
            }
        } elseif ($action === 'shop_toggle') {
            $id = trim($_POST['id'] ?? '');
            $stmt = $pdo->prepare("UPDATE ShopItem SET active = CASE active WHEN 1 THEN 0 ELSE 1 END WHERE id = ? AND guildId = ?");
            $stmt->execute([$id, $guildId]);
            $success = 'Ürün durumu güncellendi.';
        } elseif ($action === 'shop_delete') {
            $id = trim($_POST['id'] ?? '');
            $stmt = $pdo->prepare("DELETE FROM ShopItem WHERE id = ? AND guildId = ?");
            $stmt->execute([$id, $guildId]);
            $success = 'Ürün silindi.';
        }
    } catch (Throwable $e) {
        $error = 'İşlem başarısız: ' . $e->getMessage();
    }
}

$config = getEconomyConfig($guildId);
$stats = getEconomyStats($guildId);
$breakdown = getGameBreakdown($guildId);
$series = getEconomySeries($guildId, 7);
$logs = getEconomyLogs($guildId, 50, $_GET['log_type'] ?? '');
$shop = getShopItems($guildId);
$users = getEconomyUsers($guildId, 50);
$top = getEconomyRankings($guildId);

$activeTab = $_GET['tab'] ?? ($_POST['tab'] ?? 'overview');
if (!in_array($activeTab, ['overview', 'games', 'users', 'market', 'logs'], true)) $activeTab = 'overview';

// Grafik verisi (7 gün, boş günleri doldur)
$seriesByDay = [];
foreach ($series as $s) { $seriesByDay[$s['day']] = $s; }
$chartDays = []; $chartEarned = []; $chartSpent = [];
for ($i = 6; $i >= 0; $i--) {
    $d = date('Y-m-d', strtotime("-$i days"));
    $chartDays[] = date('d/m', strtotime($d));
    $chartEarned[] = (int)($seriesByDay[$d]['earned'] ?? 0);
    $chartSpent[] = (int)($seriesByDay[$d]['spent'] ?? 0);
}
$maxBar = max(1, max(array_merge($chartEarned, $chartSpent, [1])));

$currency = h($config['currencyName']);
$gamesOn = (int)$config['gamesEnabled'] === 1;
$totalPlays = 0; $totalWagered = 0;
foreach ($breakdown as $g) { $totalPlays += (int)$g['plays']; $totalWagered += (int)$g['wagered']; }

function gameName(string $type): string {
    $names = ['coinflip' => 'Yazı-Tura', 'slot' => 'Slot', 'roulette' => 'Rulet', 'dice' => 'Zar'];
    return $names[$type] ?? $type;
}
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Ekonomi</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <?php include __DIR__ . '/includes/header.php'; ?>

    <div class="container">
        <div class="page-header eco-header">
            <div>
                <h1>Ekonomi Merkezi</h1>
                <p>Coin sistemi, oyun ayarları, market ve işlem kayıtları</p>
            </div>
            <div class="eco-header-badges">
                <span class="pill <?= $gamesOn ? 'pill-success' : 'pill-danger' ?>">🎮 Oyunlar <?= $gamesOn ? 'Açık' : 'Kapalı' ?></span>
                <span class="pill">💰 <?= $currency ?></span>
                <span class="pill">🏦 <?= number_format((int)($stats['users'] ?? 0)) ?> cüzdan</span>
            </div>
        </div>

        <?php if ($success): ?><div class="alert alert-success"><?= h($success) ?></div><?php endif; ?>
        <?php if ($error): ?><div class="alert alert-danger"><?= h($error) ?></div><?php endif; ?>

        <div class="tabs">
            <a href="?tab=overview" class="tab <?= $activeTab === 'overview' ? 'active' : '' ?>">Genel Bakış</a>
            <a href="?tab=games" class="tab <?= $activeTab === 'games' ? 'active' : '' ?>">Oyun Ayarları</a>
            <a href="?tab=users" class="tab <?= $activeTab === 'users' ? 'active' : '' ?>">Kullanıcılar</a>
            <a href="?tab=market" class="tab <?= $activeTab === 'market' ? 'active' : '' ?>">Market</a>
            <a href="?tab=logs" class="tab <?= $activeTab === 'logs' ? 'active' : '' ?>">İşlem Kayıtları</a>
        </div>

        <?php if ($activeTab === 'overview'): ?>
        <div class="stats-grid">
            <div class="stat-card accent-gold"><div class="stat-icon">💰</div><div class="stat-info"><h3><?= number_format((int)($stats['balance'] ?? 0)) ?></h3><p>Toplam Dolaşımdaki <?= $currency ?></p></div></div>
            <div class="stat-card accent-green"><div class="stat-icon">📈</div><div class="stat-info"><h3><?= number_format((int)($stats['earned'] ?? 0)) ?></h3><p>Toplam Kazanım</p></div></div>
            <div class="stat-card accent-red"><div class="stat-icon">📉</div><div class="stat-info"><h3><?= number_format((int)($stats['spent'] ?? 0)) ?></h3><p>Toplam Harcama</p></div></div>
            <div class="stat-card accent-blue"><div class="stat-icon">🎲</div><div class="stat-info"><h3><?= number_format($totalPlays) ?></h3><p>Oynanan Oyun (<?= number_format($totalWagered) ?> bahis)</p></div></div>
        </div>

        <div class="eco-grid">
            <div class="card">
                <div class="card-header">Son 7 Gün İşlem Hacmi</div>
                <div class="card-body">
                    <?php if (array_sum($chartEarned) + array_sum($chartSpent) === 0): ?>
                        <p class="muted">Son 7 günde işlem kaydı yok.</p>
                    <?php else: ?>
                    <div class="bar-chart">
                        <?php foreach ($chartDays as $idx => $day): ?>
                        <div class="bar-col">
                            <div class="bar-stack">
                                <div class="bar bar-earned" style="height:<?= (int)round(($chartEarned[$idx] / $maxBar) * 140) ?>px" title="Kazanım: <?= $chartEarned[$idx] ?>"></div>
                                <div class="bar bar-spent" style="height:<?= (int)round(($chartSpent[$idx] / $maxBar) * 140) ?>px" title="Harcama: <?= $chartSpent[$idx] ?>"></div>
                            </div>
                            <div class="bar-label"><?= h($day) ?></div>
                            <div class="bar-value"><?= number_format($chartEarned[$idx] + $chartSpent[$idx]) ?></div>
                        </div>
                        <?php endforeach; ?>
                    </div>
                    <div class="legend"><span class="dot dot-earned"></span> Kazanım <span class="dot dot-spent"></span> Harcama</div>
                    <?php endif; ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header">Oyun Bazlı Döküm</div>
                <div class="card-body">
                    <?php if (empty($breakdown)): ?>
                        <p class="muted">Henüz oyun oynanmamış.</p>
                    <?php else: ?>
                    <table class="table compact">
                        <thead><tr><th>Oyun</th><th>Oynama</th><th>Kazanma</th><th>Kaybetme</th><th>Bahis</th><th>Kasa Net</th></tr></thead>
                        <tbody>
                        <?php foreach ($breakdown as $g): $house = -((int)$g['net']); ?>
                            <tr>
                                <td><strong><?= h(gameName($g['type'])) ?></strong></td>
                                <td><?= number_format((int)$g['plays']) ?></td>
                                <td class="text-success"><?= number_format((int)$g['wins']) ?></td>
                                <td class="text-danger"><?= number_format((int)$g['losses']) ?></td>
                                <td><?= number_format((int)$g['wagered']) ?></td>
                                <td class="<?= $house >= 0 ? 'text-success' : 'text-danger' ?>"><?= ($house >= 0 ? '+' : '') . number_format($house) ?></td>
                            </tr>
                        <?php endforeach; ?>
                        </tbody>
                    </table>
                    <p class="muted" style="margin-top:10px;font-size:13px;">Kasa neti: oyuncuların net kaybı (pozitif = kasa kazanıyor).</p>
                    <?php endif; ?>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header">En Zenginler</div>
            <div class="card-body">
                <table class="table">
                    <thead><tr><th>#</th><th>Kullanıcı</th><th>Bakiye</th><th>Toplam Kazanım</th><th>Toplam Harcama</th></tr></thead>
                    <tbody>
                    <?php foreach ($top as $i => $row): ?>
                        <tr>
                            <td><span class="rank-badge rank-<?= $i < 3 ? $i + 1 : 'n' ?>"><?= $i + 1 ?></span></td>
                            <td><?= h($row['userName']) ?></td>
                            <td><strong><?= number_format((int)$row['balance']) ?></strong> <?= $currency ?></td>
                            <td class="text-success">+<?= number_format((int)$row['totalEarned']) ?></td>
                            <td class="text-danger">-<?= number_format((int)$row['totalSpent']) ?></td>
                        </tr>
                    <?php endforeach; ?>
                    <?php if (empty($top)): ?><tr><td colspan="5" class="muted">Henüz veri yok.</td></tr><?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>

        <?php elseif ($activeTab === 'games'): ?>
        <form method="post" class="card">
                <?= csrf_field() ?>
            <input type="hidden" name="action" value="save_config">
            <input type="hidden" name="tab" value="games">
            <div class="card-header">Oyun ve Ödül Ayarları</div>
            <div class="card-body">
                <div class="form-grid">
                    <div class="form-section">
                        <h3 class="section-title">Genel</h3>
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="checkbox" name="gamesEnabled" <?= $gamesOn ? 'checked' : '' ?>>
                                Oyunlar aktif (coinflip, slot, rulet, zar)
                            </label>
                        </div>
                        <div class="form-group">
                            <label>Para Birimi Adı</label>
                            <input type="text" name="currencyName" value="<?= $currency ?>" maxlength="20">
                        </div>
                        <div class="form-group">
                            <label>Kasa Avantajı (%) <span class="muted">— bilgilendirme</span></label>
                            <input type="number" name="houseEdge" value="<?= (int)$config['houseEdge'] ?>" min="0" max="50">
                        </div>
                    </div>

                    <div class="form-section">
                        <h3 class="section-title">Günlük & Çalışma</h3>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Günlük Ödül</label>
                                <input type="number" name="dailyReward" value="<?= (int)$config['dailyReward'] ?>" min="0">
                            </div>
                            <div class="form-group">
                                <label>Günlük Bekleme (sn)</label>
                                <input type="number" name="dailyCooldown" value="<?= (int)$config['dailyCooldown'] ?>" min="0">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Çalışma Min</label>
                                <input type="number" name="workMin" value="<?= (int)$config['workMin'] ?>" min="0">
                            </div>
                            <div class="form-group">
                                <label>Çalışma Max</label>
                                <input type="number" name="workMax" value="<?= (int)$config['workMax'] ?>" min="0">
                            </div>
                            <div class="form-group">
                                <label>Çalışma Bekleme (sn)</label>
                                <input type="number" name="workCooldown" value="<?= (int)$config['workCooldown'] ?>" min="0">
                            </div>
                        </div>
                    </div>

                    <div class="form-section full">
                        <h3 class="section-title">Maksimum Bahis Limitleri</h3>
                        <div class="form-row four">
                            <div class="form-group">
                                <label>🪙 Yazı-Tura</label>
                                <input type="number" name="coinflipMaxBet" value="<?= (int)$config['coinflipMaxBet'] ?>" min="1">
                            </div>
                            <div class="form-group">
                                <label>🎰 Slot</label>
                                <input type="number" name="slotMaxBet" value="<?= (int)$config['slotMaxBet'] ?>" min="1">
                            </div>
                            <div class="form-group">
                                <label>🎡 Rulet</label>
                                <input type="number" name="rouletteMaxBet" value="<?= (int)$config['rouletteMaxBet'] ?>" min="1">
                            </div>
                            <div class="form-group">
                                <label>🎲 Zar</label>
                                <input type="number" name="diceMaxBet" value="<?= (int)$config['diceMaxBet'] ?>" min="1">
                            </div>
                        </div>
                        <p class="muted">Bot komutlarından da ayarlanabilir: <code>.ekonomi-ayar &lt;ayar&gt; &lt;değer&gt;</code></p>
                    </div>
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn btn-primary">Ayarları Kaydet</button>
                </div>
            </div>
        </form>

        <?php elseif ($activeTab === 'users'): ?>
        <div class="eco-grid">
            <div class="card">
                <div class="card-header">Bakiye Düzenle</div>
                <div class="card-body">
                    <form method="post">
                <?= csrf_field() ?>
                        <input type="hidden" name="action" value="adjust_balance">
                        <input type="hidden" name="tab" value="users">
                        <div class="form-group">
                            <label>Kullanıcı ID</label>
                            <input type="text" name="userId" placeholder="Micup kullanıcı ID" required>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>İşlem</label>
                                <select name="mode">
                                    <option value="add">Ekle / Çıkar (+/- miktar)</option>
                                    <option value="set">Bakiye olarak ayarla</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Miktar</label>
                                <input type="number" name="amount" required>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Sebep (log)</label>
                            <input type="text" name="reason" value="Panel düzenlemesi">
                        </div>
                        <button type="submit" class="btn btn-primary">Uygula</button>
                        <p class="muted" style="margin-top:10px;font-size:13px;">Çıkarmak için negatif miktar girin (örn. -500). İşlem EconomyLog'a kaydedilir.</p>
                    </form>
                </div>
            </div>
            <div class="card">
                <div class="card-header">Hızlı Bilgi</div>
                <div class="card-body">
                    <ul class="info-list">
                        <li><span>Kayıtlı Cüzdan</span><strong><?= number_format((int)($stats['users'] ?? 0)) ?></strong></li>
                        <li><span>Toplam Bakiye</span><strong><?= number_format((int)($stats['balance'] ?? 0)) ?> <?= $currency ?></strong></li>
                        <li><span>Toplam İşlem</span><strong><?= number_format((int)($stats['logs'] ?? 0)) ?></strong></li>
                        <li><span>Oyunlar</span><strong class="<?= $gamesOn ? 'text-success' : 'text-danger' ?>"><?= $gamesOn ? 'Açık' : 'Kapalı' ?></strong></li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Cüzdanlar</div>
            <div class="card-body">
                <table class="table">
                    <thead><tr><th>#</th><th>Kullanıcı</th><th>ID</th><th>Bakiye</th><th>Kazanım</th><th>Harcama</th></tr></thead>
                    <tbody>
                    <?php foreach ($users as $i => $u): ?>
                        <tr>
                            <td><?= $i + 1 ?></td>
                            <td><?= h($u['userName']) ?></td>
                            <td><code><?= h($u['userId']) ?></code></td>
                            <td><strong><?= number_format((int)$u['balance']) ?></strong></td>
                            <td class="text-success">+<?= number_format((int)$u['totalEarned']) ?></td>
                            <td class="text-danger">-<?= number_format((int)$u['totalSpent']) ?></td>
                        </tr>
                    <?php endforeach; ?>
                    <?php if (empty($users)): ?><tr><td colspan="6" class="muted">Henüz cüzdan yok.</td></tr><?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>

        <?php elseif ($activeTab === 'market'): ?>
        <div class="eco-grid">
            <div class="card">
                <div class="card-header">Ürün Ekle</div>
                <div class="card-body">
                    <form method="post">
                <?= csrf_field() ?>
                        <input type="hidden" name="action" value="shop_add">
                        <input type="hidden" name="tab" value="market">
                        <div class="form-row">
                            <div class="form-group" style="flex:2">
                                <label>Ürün Adı</label>
                                <input type="text" name="name" required maxlength="60">
                            </div>
                            <div class="form-group">
                                <label>Fiyat (<?= $currency ?>)</label>
                                <input type="number" name="price" required min="1">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Açıklama</label>
                            <input type="text" name="description" maxlength="200">
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Rol ID (opsiyonel, satın alımda verilir)</label>
                                <input type="text" name="roleId" placeholder="123456789012345678">
                            </div>
                            <div class="form-group">
                                <label>Emoji</label>
                                <input type="text" name="emoji" placeholder="📦">
                            </div>
                        </div>
                        <button type="submit" class="btn btn-primary">Ürün Ekle</button>
                    </form>
                </div>
            </div>
            <div class="card">
                <div class="card-header">Market Durumu</div>
                <div class="card-body">
                    <ul class="info-list">
                        <li><span>Toplam Ürün</span><strong><?= count($shop) ?></strong></li>
                        <li><span>Aktif Ürün</span><strong><?= count(array_filter($shop, fn($i) => (int)$i['active'] === 1)) ?></strong></li>
                        <li><span>Para Birimi</span><strong><?= $currency ?></strong></li>
                    </ul>
                    <p class="muted" style="margin-top:12px;font-size:13px;">Kullanıcılar botta <code>.market</code> ve <code>.satinal &lt;ad&gt;</code> ile alışveriş yapar. Rol ID verilmişse ürün alımında rol otomatik verilir.</p>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header">Ürünler</div>
            <div class="card-body">
                <table class="table">
                    <thead><tr><th>Ürün</th><th>Fiyat</th><th>Açıklama</th><th>Rol</th><th>Durum</th><th>İşlem</th></tr></thead>
                    <tbody>
                    <?php foreach ($shop as $item): ?>
                        <tr>
                            <td><?= h(($item['emoji'] ? $item['emoji'] . ' ' : '') . $item['name']) ?></td>
                            <td><strong><?= number_format((int)$item['price']) ?></strong> <?= $currency ?></td>
                            <td><?= h($item['description'] ?? '-') ?></td>
                            <td><?= $item['roleId'] ? '<code>' . h($item['roleId']) . '</code>' : '-' ?></td>
                            <td>
                                <span class="pill <?= (int)$item['active'] === 1 ? 'pill-success' : 'pill-danger' ?>">
                                    <?= (int)$item['active'] === 1 ? 'Aktif' : 'Pasif' ?>
                                </span>
                            </td>
                            <td class="actions-cell">
                                <form method="post" style="display:inline">
                <?= csrf_field() ?>
                                    <input type="hidden" name="action" value="shop_toggle">
                                    <input type="hidden" name="tab" value="market">
                                    <input type="hidden" name="id" value="<?= h($item['id']) ?>">
                                    <button type="submit" class="btn btn-sm"><?= (int)$item['active'] === 1 ? 'Pasifleştir' : 'Aktifleştir' ?></button>
                                </form>
                                <form method="post" style="display:inline" onsubmit="return confirm('Ürünü silmek istediğinize emin misiniz?');">
                <?= csrf_field() ?>
                                    <input type="hidden" name="action" value="shop_delete">
                                    <input type="hidden" name="tab" value="market">
                                    <input type="hidden" name="id" value="<?= h($item['id']) ?>">
                                    <button type="submit" class="btn btn-sm btn-danger">Sil</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    <?php if (empty($shop)): ?><tr><td colspan="6" class="muted">Henüz ürün yok. Soldaki formdan ekleyebilirsiniz.</td></tr><?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>

        <?php elseif ($activeTab === 'logs'): ?>
        <div class="card">
            <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <span>Son İşlemler</span>
                <form method="get" class="inline-filter">
                    <input type="hidden" name="tab" value="logs">
                    <select name="log_type" onchange="this.form.submit()">
                        <option value="">Tüm türler</option>
                        <?php foreach (['daily','work','coinflip','slot','roulette','dice','shop','transfer','panel'] as $t): ?>
                            <option value="<?= $t ?>" <?= ($_GET['log_type'] ?? '') === $t ? 'selected' : '' ?>><?= $t ?></option>
                        <?php endforeach; ?>
                    </select>
                </form>
            </div>
            <div class="card-body">
                <table class="table">
                    <thead><tr><th>Zaman</th><th>Kullanıcı</th><th>Tür</th><th>Miktar</th><th>Bakiye Sonrası</th><th>Detay</th></tr></thead>
                    <tbody>
                    <?php foreach ($logs as $log): $amt = (int)$log['amount']; ?>
                        <tr>
                            <td class="muted"><?= h($log['createdAt']) ?></td>
                            <td><?= h($log['userName']) ?></td>
                            <td><span class="type-badge"><?= h($log['type']) ?></span></td>
                            <td class="<?= $amt >= 0 ? 'text-success' : 'text-danger' ?>"><strong><?= ($amt >= 0 ? '+' : '') . number_format($amt) ?></strong></td>
                            <td><?= number_format((int)$log['balanceAfter']) ?></td>
                            <td class="muted"><?= h($log['detail'] ?? '-') ?></td>
                        </tr>
                    <?php endforeach; ?>
                    <?php if (empty($logs)): ?><tr><td colspan="6" class="muted">Henüz işlem kaydı yok. Oyunlar oynandıkça veya daily/work kullanıldıkça burada görünecek.</td></tr><?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>
        <?php endif; ?>
    </div>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
