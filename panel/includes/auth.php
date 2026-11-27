<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
function isLoggedIn(): bool {
    return isset($_SESSION['logged_in']) && $_SESSION['logged_in'] === true;
}

function verifyUser(string $username, string $password): bool {
    $expectedUser = (string)env('PANEL_USER', '');
    $expectedPass = (string)env('PANEL_PASS', '');
    if ($expectedUser === '' || $expectedPass === '') {
        error_log('PANEL_USER/PANEL_PASS tanimli degil; giris reddedildi.');
        return false;
    }

    // Sabit zamanlı karşılaştırma
    $userOk = hash_equals($expectedUser, $username);
    $passOk = hash_equals($expectedPass, $password);

    if ($userOk && $passOk) {
        $_SESSION['logged_in'] = true;
        $_SESSION['username'] = $username;
        $_SESSION['login_at'] = time();
        return true;
    }

    return false;
}

function logout(): void {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        $options = [
            'expires' => time() - 42000,
            'path' => $params['path'] ?? '/',
            'domain' => $params['domain'] ?? '',
            'secure' => !empty($params['secure']),
            'httponly' => !empty($params['httponly']),
        ];
        if (!empty($params['samesite'])) $options['samesite'] = $params['samesite'];
        setcookie(session_name(), '', $options);
    }
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
}
