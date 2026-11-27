<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && isset($_POST['logout'])) {
    if (function_exists('csrf_verify') && csrf_verify()) {
        logout();
    } else {
        // CSRF yoksa bile oturumu kapatma denemesi yapılmasın; güvenli tarafta kal
        http_response_code(403);
        die('Geçersiz güvenlik doğrulaması.');
    }
    header('Location: index.php');
    exit;
}

$current = basename($_SERVER['PHP_SELF'] ?? '');
$nav = function(string $href, string $label) use ($current): string {
    $active = $current === $href ? ' class="active"' : '';
    return '<a href="' . htmlspecialchars($href, ENT_QUOTES, 'UTF-8') . '"' . $active . '>' . htmlspecialchars($label, ENT_QUOTES, 'UTF-8') . '</a>';
};
$csrf = function_exists('csrf_field') ? csrf_field() : '';
?>
    <nav class="navbar">
        <div class="nav-brand">
            <a href="dashboard.php"><span class="brand-mark">A</span> ASPHODEL</a>
        </div>
        <div class="nav-links">
            <?= $nav('dashboard.php', 'Dashboard') ?>
            <?= $nav('systems.php', 'Sistemler') ?>
            <?= $nav('commands.php', 'Komutlar') ?>
            <?= $nav('commandsettings.php', 'Komut Ayarları') ?>
            <?= $nav('customcommands.php', 'Özel Komutlar') ?>
            <?= $nav('autoreply.php', 'Oto Cevap') ?>
            <?= $nav('economy.php', 'Ekonomi') ?>
            <?= $nav('logs.php', 'Loglar') ?>
            <?= $nav('rankings.php', 'Sıralamalar') ?>
            <?= $nav('members.php', 'Üyeler') ?>
            <?= $nav('rooms.php', 'Özel Odalar') ?>
            <?= $nav('roles.php', 'Roller') ?>
            <?= $nav('settings.php', 'Ayarlar') ?>
            <form method="post" action="index.php" class="nav-logout-form" style="display:inline;margin:0;">
                <?= csrf_field() ?>
                <?= $csrf ?>
                <input type="hidden" name="logout" value="1">
                <button type="submit" class="nav-logout" style="background:none;border:none;cursor:pointer;padding:0;font:inherit;color:inherit;">Çıkış</button>
            </form>
        </div>
    </nav>

    <main class="main-content">
