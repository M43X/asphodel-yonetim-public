<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
require_once __DIR__ . '/includes/security.php';
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/auth.php';

if (isLoggedIn()) {
    header('Location: dashboard.php');
    exit;
}

$error = '';
$clientIp = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_csrf();
    if (!csrf_verify()) {
        $error = 'Oturum doğrulaması başarısız oldu. Sayfayı yenileyip tekrar deneyin.';
    } else {
        $limit = login_rate_limit_check($clientIp);
        if (!$limit['allowed']) {
            $mins = max(1, (int)ceil(($limit['retry_after'] ?? 60) / 60));
            $error = 'Çok fazla başarısız giriş denemesi. Lütfen yaklaşık ' . $mins . ' dakika sonra tekrar deneyin.';
        } else {
            $username = trim((string)($_POST['username'] ?? ''));
            $password = (string)($_POST['password'] ?? '');

            if ($username !== '' && verifyUser($username, $password)) {
                login_rate_limit_clear($clientIp);
                session_regenerate_id(true);
                header('Location: dashboard.php');
                exit;
            } else {
                login_rate_limit_fail($clientIp);
                // zamanlama tarafı için sabit gecikme hissi (küçük)
                usleep(250000);
                $error = 'Geçersiz kullanıcı adı veya şifre.';
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASPHODEL Panel - Giriş</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body class="login-page">
    <div class="login-container">
        <div class="login-box">
            <div class="login-brand">A</div>
            <h1>ASPHODEL Panel</h1>
            <p class="subtitle">Bot yönetim paneline hoş geldiniz</p>

            <?php if ($error): ?><div class="alert alert-error"><?= h($error) ?></div><?php endif; ?>

            <form method="POST" autocomplete="on">
                <?= csrf_field() ?>
                <div class="form-group">
                    <label for="username">Kullanıcı Adı</label>
                    <input type="text" id="username" name="username" placeholder="Kullanıcı adınız" required autofocus>
                </div>
                <div class="form-group">
                    <label for="password">Şifre</label>
                    <input type="password" id="password" name="password" placeholder="Şifreniz" required>
                </div>
                <button type="submit" class="btn btn-primary btn-block">Panele Giriş Yap</button>
            </form>

            <p class="login-footer">Giriş bilgilerini <code>.env</code> içindeki <code>PANEL_USER</code> / <code>PANEL_PASS</code> ile güncelleyin. Uzaktan erişimde güçlü şifre kullanın.</p>
        </div>
    </div>
</body>
</html>
