<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
declare(strict_types=1);

/**
 * Güvenlik bootstrap: güvenli oturum başlatma, CSRF ve giriş hız sınırlama.
 * session_start() çağrılmadan önce include edilmelidir.
 */

if (!function_exists('panel_is_https')) {
    function panel_is_https(): bool {
        if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') return true;
        if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string)$_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https') return true;
        if (!empty($_SERVER['HTTP_X_FORWARDED_SSL']) && strtolower((string)$_SERVER['HTTP_X_FORWARDED_SSL']) === 'on') return true;
        if (!empty($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443) return true;
        return false;
    }
}

if (session_status() === PHP_SESSION_NONE) {
    $secure = panel_is_https();
    $cookieParams = session_get_cookie_params();
    // PHP 7.3+ array params ile SameSite desteklenir
    if (PHP_VERSION_ID >= 70300) {
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => $cookieParams['path'] ?? '/',
            'domain' => $cookieParams['domain'] ?? '',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    } else {
        session_set_cookie_params(0, ($cookieParams['path'] ?? '/') . '; samesite=Lax', $cookieParams['domain'] ?? '', $secure, true);
    }
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('ASPHODELSESS');
    session_start();
}

if (!function_exists('csrf_token')) {
    function csrf_token(): string {
        if (empty($_SESSION['_csrf_token']) || !is_string($_SESSION['_csrf_token'])) {
            $_SESSION['_csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['_csrf_token'];
    }
}

if (!function_exists('csrf_field')) {
    function csrf_field(): string {
        return '<input type="hidden" name="_csrf" value="' . htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') . '">';
    }
}

if (!function_exists('csrf_verify')) {
    function csrf_verify(?string $token = null): bool {
        $token = $token ?? (string)($_POST['_csrf'] ?? '');
        $session = $_SESSION['_csrf_token'] ?? '';
        if (!is_string($session) || $session === '' || $token === '') return false;
        return hash_equals($session, $token);
    }
}

if (!function_exists('require_csrf')) {
    function require_csrf(): void {
        if (!csrf_verify()) {
            http_response_code(403);
            die('Geçersiz veya eksik güvenlik doğrulaması (CSRF). Lütfen sayfayı yenileyip tekrar deneyin.');
        }
    }
}

if (!function_exists('login_rate_limit_check')) {
    /**
     * Basit giriş denemesi sınırlandırma (IP bazlı).
     * @return array{allowed:bool, retry_after:int}
     */
    function login_rate_limit_check(string $ip): array {
        $dir = rtrim(sys_get_temp_dir(), '/\\') . '/asphodel-panel-login';
        if (!is_dir($dir)) @mkdir($dir, 0700, true);
        $key = $dir . '/' . sha1($ip) . '.json';
        $now = time();
        $window = 900; // 15 dk
        $max = 10;     // pencere başına deneme
        $data = ['count' => 0, 'reset' => $now + $window];
        if (is_file($key)) {
            $raw = @file_get_contents($key);
            $decoded = $raw ? json_decode($raw, true) : null;
            if (is_array($decoded)) $data = array_merge($data, $decoded);
        }
        if (($data['reset'] ?? 0) <= $now) {
            $data = ['count' => 0, 'reset' => $now + $window];
        }
        if (($data['count'] ?? 0) >= $max) {
            return ['allowed' => false, 'retry_after' => max(1, (int)$data['reset'] - $now)];
        }
        return ['allowed' => true, 'retry_after' => 0];
    }
}

if (!function_exists('login_rate_limit_fail')) {
    function login_rate_limit_fail(string $ip): void {
        $dir = rtrim(sys_get_temp_dir(), '/\\') . '/asphodel-panel-login';
        if (!is_dir($dir)) @mkdir($dir, 0700, true);
        $key = $dir . '/' . sha1($ip) . '.json';
        $now = time();
        $window = 900; $max = 10;
        $data = ['count' => 0, 'reset' => $now + $window];
        if (is_file($key)) {
            $raw = @file_get_contents($key);
            $decoded = $raw ? json_decode($raw, true) : null;
            if (is_array($decoded)) $data = array_merge($data, $decoded);
        }
        if (($data['reset'] ?? 0) <= $now) $data = ['count' => 0, 'reset' => $now + $window];
        $data['count'] = (int)($data['count'] ?? 0) + 1;
        @file_put_contents($key, json_encode($data), LOCK_EX);
    }
}

if (!function_exists('login_rate_limit_clear')) {
    function login_rate_limit_clear(string $ip): void {
        $dir = rtrim(sys_get_temp_dir(), '/\\') . '/asphodel-panel-login';
        $key = $dir . '/' . sha1($ip) . '.json';
        if (is_file($key)) @unlink($key);
    }
}


if (!headers_sent()) {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: same-origin');
    header('Permissions-Policy: geolocation=(), microphone=(), camera=()');
    // Basit CSP: mevcut inline stil/script kullanımını kırmamak için gevşek tutuldu
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
}
