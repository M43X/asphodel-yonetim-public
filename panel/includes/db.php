<?php

/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */
declare(strict_types=1);

// Panel artık botun Prisma veritabanını doğrudan kullanır (tek kaynak).
$dbPath = __DIR__ . '/../../prisma/database/ASPHODEL.db';
if (!file_exists($dbPath)) {
    die('Veritabanı bulunamadı. Önce: npm install && npx prisma db push');
}

try {
    $pdo = new PDO('sqlite:' . $dbPath);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    die('Veritabanı bağlantı hatası: ' . $e->getMessage());
}

/** getenv -> kök .env dosyası -> varsayılan */
function env(string $key, string $default = ''): string {
    $value = getenv($key);
    if ($value !== false && $value !== '') return (string)$value;

    $envFile = __DIR__ . '/../../.env';
    if (file_exists($envFile)) {
        foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#') continue;
            [$k, $v] = array_pad(explode('=', $line, 2), 2, '');
            if (trim($k) === $key) return trim($v, "\"' \t\n\r\0\x0B");
        }
    }
    return $default;
}

function panelConfigPath(): string {
    return __DIR__ . '/config.json';
}

function getPanelConfig(): array {
    $path = panelConfigPath();
    if (!file_exists($path)) return [];
    $data = json_decode((string)file_get_contents($path), true);
    return is_array($data) ? $data : [];
}

function savePanelConfig(array $config): void {
    file_put_contents(panelConfigPath(), json_encode($config, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
}

function getCurrentGuildId(): string {
    global $pdo;
    $config = getPanelConfig();
    if (!empty($config['guild_id'])) return (string)$config['guild_id'];
    if (env('GUILD_ID')) return env('GUILD_ID');
    $id = $pdo->query("SELECT guildId FROM Guild LIMIT 1")->fetchColumn();
    return $id ? (string)$id : 'default';
}

function getSettings(): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT guildId, name, prefix, logChannel, autoRole FROM Guild WHERE guildId = ?");
    $stmt->execute([getCurrentGuildId()]);
    $guild = $stmt->fetch() ?: [];
    $config = getPanelConfig();

    return [
        'guild_id'    => getCurrentGuildId(),
        'guild_name'  => $guild['name'] ?? '',
        'prefix'      => $guild['prefix'] ?? '.',
        'log_channel' => $guild['logChannel'] ?? '',
        'auto_role'   => $guild['autoRole'] ?? '',
        'bot_token'   => '', // token artık panelde saklanmıyor (.env kullanın)
    ];
}

function getDashboardStats(): array {
    global $pdo;
    $guildId = getCurrentGuildId();

    $count = static function (string $sql) use ($pdo, $guildId): int {
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$guildId]);
        return (int)$stmt->fetchColumn();
    };

    $stats = [
        'members'  => $count("SELECT COUNT(*) FROM Member WHERE guildId = ?"),
        'guildMembers' => $count("SELECT COUNT(*) FROM GuildMember WHERE guildId = ?"),
        'commands' => $count("SELECT COUNT(*) FROM CommandLog WHERE guildId = ?"),
        'warnings' => $count("SELECT COUNT(*) FROM Warning WHERE guildId = ? AND active = 1"),
        'cases'    => $count('SELECT COUNT(*) FROM "Case" WHERE guildId = ?'),
        'rooms'    => $count("SELECT COUNT(*) FROM PrivateRoom WHERE guildId = ?"),
    ];

    $stmt = $pdo->prepare("SELECT commandName, userName, success, executedAt FROM CommandLog WHERE guildId = ? ORDER BY executedAt DESC LIMIT 10");
    $stmt->execute([$guildId]);
    $stats['recent_commands'] = $stmt->fetchAll();

    return $stats;
}

function getAllCommands(): array {
    // Komut katalogu botun canonical komut adlarindan uretilir (panel/acik-kapama anahtarlariyla ayni).
    $catalogPath = __DIR__ . '/commands.json';
    if (file_exists($catalogPath)) {
        $catalog = json_decode((string)file_get_contents($catalogPath), true);
        if (is_array($catalog) && count($catalog) > 0) return $catalog;
    }
    return getFallbackCommands();
}

function getFallbackCommands(): array {
    return [
        // Yardımcı
        ['name' => 'ping', 'description' => 'Bot gecikmesi', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.ping'],
        ['name' => 'help', 'description' => 'Komut listesi / detay', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.help [komut]'],
        ['name' => 'uptime', 'description' => 'Bot çalışma süresi', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.uptime'],
        ['name' => 'avatar', 'description' => 'Avatar göster', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.avatar [@kullanıcı]'],
        ['name' => 'banner', 'description' => 'Kullanıcı bannerını göster', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.banner [@kullanıcı]'],
        ['name' => 'sunucubanner', 'description' => 'Sunucu bannerını göster (alias: sunucu-banner)', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.sunucubanner'],
        ['name' => 'sunucupp', 'description' => 'Sunucu ikonunu göster (alias: sunucu-pp)', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.sunucupp'],
        ['name' => 'userinfo', 'description' => 'Kullanıcı bilgileri (alias: kullanıcıbilgi)', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.userinfo [@kullanıcı]'],
        ['name' => 'serverinfo', 'description' => 'Sunucu bilgileri (alias: sunucubilgi)', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.serverinfo'],
        ['name' => 'kurucu', 'description' => 'Sunucu sahibini gösterir', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.kurucu'],
        ['name' => 'say', 'description' => 'Sunucu üye sayısı', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.say'],
        ['name' => 'say-detay', 'description' => 'Detaylı üye/kanal/rol istatistikleri', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.say-detay'],
        ['name' => 'sesistatistik', 'description' => 'Ses geçmişi / süresi', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.sesistatistik [@kullanıcı]'],
        ['name' => 'son-görülme', 'description' => 'Son çevrimiçi/çevrimdışı zamanı (alias: songorulme, songörülme)', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.son-görülme [@kullanıcı]'],
        ['name' => 'davet', 'description' => 'Bot davet linki', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.davet'],
        ['name' => 'bot-istatistik', 'description' => 'Bot istatistikleri (alias: istatistik-bot)', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.bot-istatistik'],

        // Moderasyon
        ['name' => 'ban', 'description' => 'Kullanıcı yasakla', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.ban @kullanıcı [sebep]'],
        ['name' => 'kick', 'description' => 'Kullanıcı at', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.kick @kullanıcı [sebep]'],
        ['name' => 'warn', 'description' => 'Kullanıcı uyar (alias: uyarı)', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.warn @kullanıcı [sebep]'],
        ['name' => 'warn-ayar', 'description' => 'Uyarı limiti ve otomatik eylem ayarları (alias: uyarı-ayar)', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.warn-ayar <durum|aç|kapat|limit|eylem|süre|log>'],
        ['name' => 'mute', 'description' => 'Sustur', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.mute @kullanıcı [dakika] [sebep]'],
        ['name' => 'unmute', 'description' => 'Susturmayı kaldır', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.unmute @kullanıcı'],
        ['name' => 'timeout', 'description' => 'Geçici susturma', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.timeout @kullanıcı <süre> [sebep]'],
        ['name' => 'untimeout', 'description' => 'Timeout kaldır', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.untimeout @kullanıcı'],
        ['name' => 'clear', 'description' => 'Mesaj sil (alias: sil)', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.clear <miktar>'],
        ['name' => 'eski-mesaj-sil', 'description' => '14 günden eski mesajları siler (alias: eskimesajsil)', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.eski-mesaj-sil [adet]'],
        ['name' => 'slowmode', 'description' => 'Yavaş mod', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.slowmode <saniye>'],
        ['name' => 'kilitle', 'description' => 'Kanalı kilitle / aç', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.kilitle [aç]'],
        ['name' => 'kanal-açıklama', 'description' => 'Kanal açıklaması', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.kanal-açıklama <açıklama>'],
        ['name' => 'unban', 'description' => 'Yasağı kaldır', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.unban <user ID> [sebep]'],
        ['name' => 'forceban', 'description' => 'ID ile yasakla', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.forceban <user ID> [sebep]'],
        ['name' => 'ban-list', 'description' => 'Yasaklı listesi', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.ban-list'],
        ['name' => 'snipe', 'description' => 'Son silinen mesaj', 'category' => 'moderation', 'roleCategory' => 'USER', 'usage' => '.snipe'],
        ['name' => 'hesap-koruma', 'description' => 'Yeni/sahte hesap koruması (alias: fake-hesap)', 'category' => 'moderation', 'roleCategory' => 'YONETIM', 'usage' => '.hesap-koruma <durum|aç|kapat|yaş|eylem|log>'],

        // Yönetim / Sistemler
        ['name' => 'guard', 'description' => 'Guard ayarları', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.guard [durum|on|off|ceza]'],
        ['name' => 'logchannel', 'description' => 'Log kanalı (alias: mod-log)', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.logchannel <#kanal|off>'],
        ['name' => 'rol-log', 'description' => 'Rol değişiklik log kanalı (alias: rollog)', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.rol-log <#kanal|off|durum>'],
        ['name' => 'log-gorunum', 'description' => 'Log mesajı isim/avatar görünümü (webhook)', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.log-gorunum ayarla|sifirla|durum'],
        ['name' => 'setprefix', 'description' => 'Prefix değiştir', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.setprefix <prefix>'],
        ['name' => 'filter', 'description' => 'Mesaj filtreleri (küfür, reklam, caps, kelime, medya kanalı)', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.filter <küfür|reklam|caps|action|kelime-ekle|kelime-sil|liste|medya|medya-sil>'],
        ['name' => 'karşılama-ayar', 'description' => 'Karşılama kanalı (alias: giriş-çıkış)', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.karşılama-ayar <#kanal|kapat>'],
        ['name' => 'karşılama-mesaj', 'description' => 'Karşılama mesajı', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.karşılama-mesaj <mesaj>'],
        ['name' => 'ayrılma-mesaj', 'description' => 'Ayrılma mesajı', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.ayrılma-mesaj <mesaj>'],
        ['name' => 'ayrılma-kanal', 'description' => 'Ayrılma mesajı kanalı', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.ayrılma-kanal <#kanal|kapat>'],
        ['name' => 'etiket-kanal', 'description' => 'Etiket/hoş geldin tetik kanalı', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.etiket-kanal <#kanal|kapat>'],
        ['name' => 'oto-tag', 'description' => 'Otomatik isim tagı (alias: oto-tag-kapat)', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.oto-tag <tag|kapat>'],
        ['name' => 'oto-rol', 'description' => 'Otomatik rol (alias: oto-rol-kapat, autorole)', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.oto-rol <@rol|kapat>'],
        ['name' => 'karşılama-durum', 'description' => 'Karşılama/ayrılma ayar özetini gösterir', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.karşılama-durum'],
        ['name' => 'kayıt-sistemi', 'description' => 'Rimuru tarzı butonlu kayıt sistemi ayarları', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.kayıt-sistemi <durum|aç|kapat|kanal|yetkili|erkek|kız|kayıtsız|log|tag|mesaj|yardım>'],
        ['name' => 'kayıt-sistemi-kapat', 'description' => 'Kayıt sistemini kapatır', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.kayıt-sistemi-kapat'],
        ['name' => 'durum-rol', 'description' => 'Durum metnine göre otomatik rol (alias: durumrol)', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.durum-rol ekle|sil|liste'],
        ['name' => 'kullanıcıadlarınısıfırla', 'description' => 'Tüm takma adları sıfırlar', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.kullanıcıadlarınısıfırla onayla'],
        ['name' => 'isim-düzelt', 'description' => 'Bozuk isim/takma adları düzeltir', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.isim-düzelt @kullanıcı|tumu onayla'],
        ['name' => 'sunucukur', 'description' => 'Hazır sunucu şablonu oluşturur (onaylı)', 'category' => 'administration', 'roleCategory' => 'KURUCU', 'usage' => '.sunucukur'],

        // Kayıt / Üyeler
        ['name' => 'kayıt', 'description' => 'Manuel kayıt et (alias: kayit, register)', 'category' => 'management', 'roleCategory' => 'YT', 'usage' => '.kayıt @kullanıcı [isim]'],
        ['name' => 'üyeler', 'description' => 'Üyeleri listele', 'category' => 'management', 'roleCategory' => 'YT', 'usage' => '.üyeler [sayfa]'],
        ['name' => 'referanslar', 'description' => 'Referansları gör', 'category' => 'management', 'roleCategory' => 'YT', 'usage' => '.referanslar [@kullanıcı]'],
        ['name' => 'referans-olustur', 'description' => 'Referans kodu oluştur', 'category' => 'management', 'roleCategory' => 'YT', 'usage' => '.referans-olustur'],
        ['name' => 'istatistik', 'description' => 'Sunucu/üyelik istatistikleri', 'category' => 'management', 'roleCategory' => 'YT', 'usage' => '.istatistik'],

        // Seviye
        ['name' => 'rank', 'description' => 'Seviye kartı (alias: seviye)', 'category' => 'levels', 'roleCategory' => 'USER', 'usage' => '.rank [@kullanıcı]'],
        ['name' => 'leaderboard', 'description' => 'Seviye lider tablosu (alias: top, seviye-liderlik)', 'category' => 'levels', 'roleCategory' => 'USER', 'usage' => '.leaderboard'],
        ['name' => 'level-sistemi', 'description' => 'Seviye sistemi ayarları (aç/kapat, log, duyuru)', 'category' => 'levels', 'roleCategory' => 'YONETIM', 'usage' => '.level-sistemi <durum|aç|kapat|log|duyuru>'],
        ['name' => 'leveladd', 'description' => 'XP ekle (alias: xp-ekle)', 'category' => 'levels', 'roleCategory' => 'YONETIM', 'usage' => '.leveladd @kullanıcı <xp>'],
        ['name' => 'level-ekle', 'description' => 'Seviye ekle', 'category' => 'levels', 'roleCategory' => 'YONETIM', 'usage' => '.level-ekle @kullanıcı <seviye>'],
        ['name' => 'xp-sil', 'description' => 'XP sil', 'category' => 'levels', 'roleCategory' => 'YONETIM', 'usage' => '.xp-sil @kullanıcı <xp>'],
        ['name' => 'level-sil', 'description' => 'Seviye sil (alias: level-remove)', 'category' => 'levels', 'roleCategory' => 'YONETIM', 'usage' => '.level-sil @kullanıcı <seviye>'],
        ['name' => 'levelreset', 'description' => 'Seviye sıfırla', 'category' => 'levels', 'roleCategory' => 'YONETIM', 'usage' => '.levelreset @kullanıcı'],

        // Ekonomi
        ['name' => 'bakiye', 'description' => 'Coin bakiyesi', 'category' => 'economy', 'roleCategory' => 'USER', 'usage' => '.bakiye [@kullanıcı]'],
        ['name' => 'daily', 'description' => 'Günlük ödül', 'category' => 'economy', 'roleCategory' => 'USER', 'usage' => '.daily'],
        ['name' => 'work', 'description' => 'Çalışıp coin kazan', 'category' => 'economy', 'roleCategory' => 'USER', 'usage' => '.work'],
        ['name' => 'transfer', 'description' => 'Coin gönder', 'category' => 'economy', 'roleCategory' => 'USER', 'usage' => '.transfer @kullanıcı <miktar>'],
        ['name' => 'economytop', 'description' => 'En zenginler', 'category' => 'economy', 'roleCategory' => 'USER', 'usage' => '.economytop'],
        ['name' => 'ekonomi-log', 'description' => 'Ekonomi logları', 'category' => 'economy', 'roleCategory' => 'USER', 'usage' => '.ekonomi-log [@kullanıcı]'],
        ['name' => 'addmoney', 'description' => 'Coin ekle/çıkar', 'category' => 'economy', 'roleCategory' => 'YONETIM', 'usage' => '.addmoney @kullanıcı <miktar>'],
        ['name' => 'ekonomi-ayar', 'description' => 'Ekonomi ayarları', 'category' => 'economy', 'roleCategory' => 'YONETIM', 'usage' => '.ekonomi-ayar <ayar> <değer>'],

        // Oyunlar
        ['name' => 'coinflip', 'description' => 'Yazı-tura bahis oyunu', 'category' => 'games', 'roleCategory' => 'USER', 'usage' => '.coinflip <miktar> <yazı|tura>'],
        ['name' => 'slot', 'description' => 'Slot makinesi', 'category' => 'games', 'roleCategory' => 'USER', 'usage' => '.slot <miktar>'],
        ['name' => 'roulette', 'description' => 'Rulet', 'category' => 'games', 'roleCategory' => 'USER', 'usage' => '.roulette <miktar> <kırmızı|siyah|yeşil|0-36>'],
        ['name' => 'zar', 'description' => 'Zar bahisi', 'category' => 'games', 'roleCategory' => 'USER', 'usage' => '.zar <miktar> <2-12|tek|çift>'],
        ['name' => 'oyungeçmişi', 'description' => 'Oyun geçmişi', 'category' => 'games', 'roleCategory' => 'USER', 'usage' => '.oyungeçmişi'],

        // Market
        ['name' => 'market', 'description' => 'Sunucu marketi', 'category' => 'shop', 'roleCategory' => 'USER', 'usage' => '.market'],
        ['name' => 'satinal', 'description' => 'Ürün satın al', 'category' => 'shop', 'roleCategory' => 'USER', 'usage' => '.satinal <ürün adı>'],
        ['name' => 'envanter', 'description' => 'Envanteri gör', 'category' => 'shop', 'roleCategory' => 'USER', 'usage' => '.envanter [@kullanıcı]'],
        ['name' => 'urun-ekle', 'description' => 'Markete ürün ekle', 'category' => 'shop', 'roleCategory' => 'YONETIM', 'usage' => '.urun-ekle <fiyat> <ad> [açıklama] [rol ID] [emoji]'],
        ['name' => 'urun-sil', 'description' => 'Ürün kaldır', 'category' => 'shop', 'roleCategory' => 'YONETIM', 'usage' => '.urun-sil <ürün adı>'],

        // AFK / Odalar / Müzik
        ['name' => 'afk', 'description' => 'AFK moduna geç', 'category' => 'afk', 'roleCategory' => 'USER', 'usage' => '.afk [sebep]'],
        ['name' => 'oda', 'description' => 'Özel odayı yönet', 'category' => 'rooms', 'roleCategory' => 'USER', 'usage' => '.oda [panel|ad|limit|kilit|ac|sil|kick|transfer]'],
        ['name' => 'oda-ayar', 'description' => 'Özel oda ayarları', 'category' => 'rooms', 'roleCategory' => 'YONETIM', 'usage' => '.oda-ayar [durum|trigger|kanal|kategori|limit]'],
        ['name' => 'play', 'description' => 'Müzik çal', 'category' => 'music', 'roleCategory' => 'USER', 'usage' => '.play <şarkı/URL>'],
        ['name' => 'stop', 'description' => 'Müziği durdur', 'category' => 'music', 'roleCategory' => 'USER', 'usage' => '.stop'],
        ['name' => 'skip', 'description' => 'Sonraki parça', 'category' => 'music', 'roleCategory' => 'USER', 'usage' => '.skip'],
        ['name' => 'pause', 'description' => 'Duraklat', 'category' => 'music', 'roleCategory' => 'USER', 'usage' => '.pause'],
        ['name' => 'resume', 'description' => 'Devam et', 'category' => 'music', 'roleCategory' => 'USER', 'usage' => '.resume'],
        ['name' => 'kuyruk', 'description' => 'Müzik kuyruğu', 'category' => 'music', 'roleCategory' => 'USER', 'usage' => '.kuyruk'],
        ['name' => 'volume', 'description' => 'Ses seviyesi', 'category' => 'music', 'roleCategory' => 'USER', 'usage' => '.volume <0-100>'],

        // Eğlence / Görsel
        ['name' => '8ball', 'description' => 'Sihirli 8-top', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.8ball <soru>'],
        ['name' => 'roll', 'description' => 'Zar at', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.roll [maksimum]'],
        ['name' => 'cat', 'description' => 'Kedi fotoğrafı', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.cat'],
        ['name' => 'hack', 'description' => 'Hack simülasyonu', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.hack @kullanıcı'],
        ['name' => 'aşk-ölçer', 'description' => 'Aşk uyumu hesapla', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.aşk-ölçer [@kişi1] [@kişi2]'],
        ['name' => 'random-anime', 'description' => 'Rastgele anime', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.random-anime'],
        ['name' => 'random-manga', 'description' => 'Rastgele manga', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.random-manga'],
        ['name' => 'hava-durumu', 'description' => 'Hava durumu', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.hava-durumu <şehir>'],
        ['name' => 'doğruluk-cesaret', 'description' => 'Doğruluk / cesaret', 'category' => 'fun', 'roleCategory' => 'USER', 'usage' => '.doğruluk-cesaret [doğruluk|cesaret]'],
        ['name' => 'yaz', 'description' => 'Bot ile mesaj yazdır', 'category' => 'fun', 'roleCategory' => 'YONETIM', 'usage' => '.yaz <mesaj>'],
        ['name' => 'wanted', 'description' => 'Wanted poster', 'category' => 'image', 'roleCategory' => 'USER', 'usage' => '.wanted @kullanıcı'],
        ['name' => 'jail', 'description' => 'Hapse atma', 'category' => 'image', 'roleCategory' => 'USER', 'usage' => '.jail @kullanıcı'],
        ['name' => 'blur', 'description' => 'Bulanıklaştır', 'category' => 'image', 'roleCategory' => 'USER', 'usage' => '.blur @kullanıcı'],
        ['name' => 'triggered', 'description' => 'Triggered GIF', 'category' => 'image', 'roleCategory' => 'USER', 'usage' => '.triggered @kullanıcı'],
        ['name' => 'delete', 'description' => 'Delete meme', 'category' => 'image', 'roleCategory' => 'USER', 'usage' => '.delete @kullanıcı'],

        // Roller
        ['name' => 'rol-al', 'description' => 'Rolden çık', 'category' => 'roles', 'roleCategory' => 'USER', 'usage' => '.rol-al <@rol>'],
        ['name' => 'rol-ver', 'description' => 'Rol ver', 'category' => 'roles', 'roleCategory' => 'YONETIM', 'usage' => '.rol-ver @kullanıcı <@rol>'],
        ['name' => 'rol-oluştur', 'description' => 'Rol oluştur', 'category' => 'roles', 'roleCategory' => 'YONETIM', 'usage' => '.rol-oluştur <renk> <ad>'],
        ['name' => 'buton-rol', 'description' => 'Rol butonları', 'category' => 'roles', 'roleCategory' => 'YONETIM', 'usage' => '.buton-rol <#kanal> <@roller>'],

        // Topluluk
        ['name' => 'ticket-ayar', 'description' => 'Destek paneli kur', 'category' => 'tickets', 'roleCategory' => 'YONETIM', 'usage' => '.ticket-ayar <#kanal> [kategori] [@rol]'],
        ['name' => 'ticket-kapat', 'description' => 'Destek talebi kapat', 'category' => 'tickets', 'roleCategory' => 'USER', 'usage' => '.ticket-kapat'],
        ['name' => 'çekiliş', 'description' => 'Çekiliş başlat (alias: cekilis)', 'category' => 'giveaways', 'roleCategory' => 'YONETIM', 'usage' => '.çekiliş <süre> <kazanan> <ödül>'],
        ['name' => 'reroll', 'description' => 'Çekilişi yeniden çek', 'category' => 'giveaways', 'roleCategory' => 'YONETIM', 'usage' => '.reroll <ID>'],
        ['name' => 'oylama', 'description' => 'Anket oluştur', 'category' => 'polls', 'roleCategory' => 'YONETIM', 'usage' => '.oylama <süre> <soru> | <seçenekler>'],
        ['name' => 'oneri-ayar', 'description' => 'Öneri kanalı ayarla (alias: öneri-al)', 'category' => 'suggestions', 'roleCategory' => 'YONETIM', 'usage' => '.oneri-ayar <#kanal|off>'],
        ['name' => 'öneri', 'description' => 'Öneri gönder (alias: oneri)', 'category' => 'suggestions', 'roleCategory' => 'USER', 'usage' => '.öneri <metin>'],
        ['name' => 'oneri-durum', 'description' => 'Öneriyi onayla/reddet', 'category' => 'suggestions', 'roleCategory' => 'YONETIM', 'usage' => '.oneri-durum <ID> <onay|red>'],
        ['name' => 'custom-command', 'description' => 'Özel komutları yönet', 'category' => 'custom', 'roleCategory' => 'YONETIM', 'usage' => '.custom-command <ekle|sil|liste>'],
        ['name' => 'emojiekle', 'description' => 'Sunucuya emoji ekle', 'category' => 'custom', 'roleCategory' => 'YONETIM', 'usage' => '.emojiekle <isim> <emoji|url>'],
        ['name' => 'emojiçek', 'description' => 'Emoji bilgisini/resmini al', 'category' => 'custom', 'roleCategory' => 'USER', 'usage' => '.emojiçek <emoji>'],

        // Davet Takibi
        ['name' => 'davet-takip', 'description' => 'Davet takip sistemini aç/kapat ve log ayarla', 'category' => 'invite', 'roleCategory' => 'YONETIM', 'usage' => '.davet-takip <aç|kapat|log #kanal|yenile|durum>'],
        ['name' => 'davetler', 'description' => 'Davet istatistiklerini gösterir', 'category' => 'invite', 'roleCategory' => 'USER', 'usage' => '.davetler [@kullanıcı]'],

        // Tepki Rol / Starboard / Doğrulama
        ['name' => 'tepki-rol', 'description' => 'Mesaja emoji tepkisi ile rol ver/al (reaction role)', 'category' => 'roles', 'roleCategory' => 'YONETIM', 'usage' => '.tepki-rol <ekle|sil|liste> ...'],
        ['name' => 'starboard', 'description' => 'Yıldız panosu (starboard) ayarları', 'category' => 'community', 'roleCategory' => 'YONETIM', 'usage' => '.starboard <aç|kapat|kanal #kanal|eşik N|emoji|durum>'],
        ['name' => 'doğrulama', 'description' => 'Butonla doğrulama sistemi ayarları ve paneli', 'category' => 'administration', 'roleCategory' => 'YONETIM', 'usage' => '.doğrulama <aç|kapat|kanal|rol|panel|durum>'],

        // Hatırlatıcılar
        ['name' => 'hatırlat', 'description' => 'Belirli süre sonra hatırlatma oluşturur', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.hatırlat <süre> <mesaj> [--dm]'],
        ['name' => 'hatırlatıcılarım', 'description' => 'Bekleyen hatırlatıcılarını listeler', 'category' => 'utility', 'roleCategory' => 'USER', 'usage' => '.hatırlatıcılarım'],
    ];
}

function getLevelRankings(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT userName, level, xp, messages, voiceTime FROM UserLevel WHERE guildId = ? ORDER BY xp DESC LIMIT 10");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function getEconomyRankings(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT userName, balance, totalEarned, totalSpent FROM Economy WHERE guildId = ? ORDER BY balance DESC LIMIT 10");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function getGuildSettings(): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM Guild WHERE guildId = ?");
    $stmt->execute([getCurrentGuildId()]);
    return $stmt->fetch() ?: [];
}

/** Micup log türü -> kanal eşlemeleri */
function getLogChannelMap(): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT type, channelId, enabled FROM LogChannel WHERE guildId = ?");
    $stmt->execute([getCurrentGuildId()]);
    $map = [];
    foreach ($stmt->fetchAll() as $row) {
        $map[$row['type']] = [
            'channelId' => $row['channelId'],
            'enabled'   => !empty($row['enabled']),
        ];
    }
    return $map;
}

/** Panelden gelen log kanalı eşlemelerini kaydeder. */
function saveLogChannels(array $entries): void {
    global $pdo;
    $guildId = getCurrentGuildId();
    $now = date('c');
    $stmt = $pdo->prepare("INSERT INTO LogChannel (id, guildId, type, channelId, enabled, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(guildId, type) DO UPDATE SET
            channelId = excluded.channelId,
            enabled = excluded.enabled,
            updatedAt = excluded.updatedAt");
    foreach ($entries as $type => $data) {
        $stmt->execute([
            uniqid('logch_', true),
            $guildId,
            $type,
            $data['channelId'] ?: null,
            !empty($data['enabled']) ? 1 : 0,
            $now,
        ]);
    }
}

function getGuardSettings(): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM GuardConfig WHERE guildId = ?");
    $stmt->execute([getCurrentGuildId()]);
    return $stmt->fetch() ?: [];
}

function getRegisteredMembers(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM Member WHERE guildId = ? ORDER BY registeredAt DESC");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function getGuildMembers(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare(
        "SELECT gm.userId, gm.userName, gm.isBot, gm.joinedAt, gm.syncedAt,
                m.registeredBy, m.registeredAt, m.referralCode
         FROM GuildMember gm
         LEFT JOIN Member m ON m.userId = gm.userId AND m.guildId = gm.guildId
         WHERE gm.guildId = ?
         ORDER BY gm.joinedAt DESC"
    );
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function getBotRoles(): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM BotRole WHERE guildId = ?");
    $stmt->execute([getCurrentGuildId()]);
    return $stmt->fetchAll();
}

function getPrivateRooms(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM PrivateRoom WHERE guildId = ? ORDER BY createdAt DESC");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function getPrivateRoomConfig(): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM PrivateRoomConfig WHERE guildId = ?");
    $stmt->execute([getCurrentGuildId()]);
    return $stmt->fetch() ?: [];
}

function h($value): string {
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES, 'UTF-8');
}

/* ---------------- Ekonomi paneli yardımcıları ---------------- */

/** EconomyConfig satırı yoksa Prisma varsayılanları döner. */
function getEconomyConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM EconomyConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch() ?: [];
    return array_merge([
        'currencyName'   => 'coin',
        'dailyReward'    => 100,
        'dailyCooldown'  => 86400,
        'workMin'        => 15,
        'workMax'        => 40,
        'workCooldown'   => 1800,
        'coinflipMaxBet' => 1000,
        'slotMaxBet'     => 1000,
        'rouletteMaxBet' => 1000,
        'diceMaxBet'     => 1000,
        'gamesEnabled'   => 1,
        'houseEdge'      => 5,
    ], $row);
}

function getEconomyStats(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT COUNT(*) AS users,
        COALESCE(SUM(balance),0) AS balance,
        COALESCE(SUM(totalEarned),0) AS earned,
        COALESCE(SUM(totalSpent),0) AS spent FROM Economy WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $totals = $stmt->fetch() ?: [];

    $stmt = $pdo->prepare("SELECT COUNT(*) AS logs,
        COALESCE(SUM(CASE WHEN amount > 0 THEN 1 ELSE 0 END),0) AS wins,
        COALESCE(SUM(CASE WHEN amount < 0 THEN 1 ELSE 0 END),0) AS losses
        FROM EconomyLog WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $logs = $stmt->fetch() ?: [];

    return array_merge($totals, $logs);
}

/** Oyun türüne göre oynanma / kazanç dökümü. */
function getGameBreakdown(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT type,
        COUNT(*) AS plays,
        SUM(CASE WHEN amount > 0 THEN 1 ELSE 0 END) AS wins,
        SUM(CASE WHEN amount < 0 THEN 1 ELSE 0 END) AS losses,
        COALESCE(SUM(amount),0) AS net,
        COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END),0) AS wagered
        FROM EconomyLog
        WHERE guildId = ? AND type IN ('coinflip','slot','roulette','dice')
        GROUP BY type ORDER BY plays DESC");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

/** Son N gün için günlük kazanılan/harcanan serisi (grafik için). */
function getEconomySeries(string $guildId, int $days = 7): array {
    global $pdo;
    $since = date('Y-m-d', strtotime('-' . max(0, $days - 1) . ' days'));
    $stmt = $pdo->prepare("SELECT substr(createdAt, 1, 10) AS day,
        SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) AS earned,
        SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END) AS spent,
        COUNT(*) AS transactions
        FROM EconomyLog WHERE guildId = ? AND createdAt >= ?
        GROUP BY substr(createdAt, 1, 10) ORDER BY day ASC");
    $stmt->execute([$guildId, $since]);
    return $stmt->fetchAll();
}

function getEconomyLogs(string $guildId, int $limit = 50, string $type = ''): array {
    global $pdo;
    $sql = "SELECT * FROM EconomyLog WHERE guildId = ?";
    $params = [$guildId];
    if ($type !== '') { $sql .= " AND type = ?"; $params[] = $type; }
    $sql .= " ORDER BY createdAt DESC LIMIT " . (int)$limit;
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function getShopItems(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM ShopItem WHERE guildId = ? ORDER BY price ASC");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

/** Cüzdanları bakiye according to sıralar (arama için). */
function getEconomyUsers(string $guildId, int $limit = 100): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM Economy WHERE guildId = ? ORDER BY balance DESC LIMIT " . (int)$limit);
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

/* ---------------- Özel komut yardımcıları ---------------- */

function uuid4(): string {
    $d = random_bytes(16);
    $d[6] = chr((ord($d[6]) & 0x0f) | 0x40);
    $d[8] = chr((ord($d[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($d), 4));
}

function getCustomCommands(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM CustomCommand WHERE guildId = ? ORDER BY name ASC");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function getCustomCommandById(string $guildId, string $id): ?array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM CustomCommand WHERE guildId = ? AND id = ? LIMIT 1");
    $stmt->execute([$guildId, $id]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function getCustomCommandByName(string $guildId, string $name): ?array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM CustomCommand WHERE guildId = ? AND name = ? LIMIT 1");
    $stmt->execute([$guildId, $name]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function upsertCustomCommand(string $guildId, string $name, string $response, string $createdBy): void {
    global $pdo;
    $existing = getCustomCommandByName($guildId, $name);
    if ($existing) {
        $stmt = $pdo->prepare("UPDATE CustomCommand SET response = ?, createdBy = ? WHERE guildId = ? AND name = ?");
        $stmt->execute([$response, $createdBy, $guildId, $name]);
        return;
    }
    $stmt = $pdo->prepare("INSERT INTO CustomCommand (id, guildId, name, response, uses, createdBy, createdAt) VALUES (?,?,?,?,?,?,?)");
    $stmt->execute([uuid4(), $guildId, $name, $response, 0, $createdBy, gmdate('c')]);
}

function deleteCustomCommand(string $guildId, string $id): int {
    global $pdo;
    $stmt = $pdo->prepare("DELETE FROM CustomCommand WHERE guildId = ? AND id = ?");
    $stmt->execute([$guildId, $id]);
    return $stmt->rowCount();
}

/* ---------------- Oto cevap yardımcıları (yalnızca panel) ---------------- */

function getAutoReplyConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM AutoReplyConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch() ?: [];
    return array_merge([
        'enabled'         => 0,
        'caseSensitive'   => 0,
        'ignoreCommands'  => 1,
        'replyAll'        => 0,
        'cooldownSeconds' => 5,
    ], $row);
}

function saveAutoReplyConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO AutoReplyConfig
        (id, guildId, enabled, caseSensitive, ignoreCommands, replyAll, cooldownSeconds, updatedAt)
        VALUES (?,?,?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET
            enabled=excluded.enabled,
            caseSensitive=excluded.caseSensitive,
            ignoreCommands=excluded.ignoreCommands,
            replyAll=excluded.replyAll,
            cooldownSeconds=excluded.cooldownSeconds,
            updatedAt=excluded.updatedAt");
    $stmt->execute([
        uuid4(),
        $guildId,
        (int)($data['enabled'] ?? 0),
        (int)($data['caseSensitive'] ?? 0),
        (int)($data['ignoreCommands'] ?? 0),
        (int)($data['replyAll'] ?? 0),
        max(0, min(3600, (int)($data['cooldownSeconds'] ?? 5))),
        gmdate('c'),
    ]);
}

function getAutoReplyRules(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM AutoReplyRule WHERE guildId = ? ORDER BY priority DESC, createdAt ASC");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function getAutoReplyRuleById(string $guildId, string $id): ?array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM AutoReplyRule WHERE guildId = ? AND id = ? LIMIT 1");
    $stmt->execute([$guildId, $id]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function getAutoReplyRuleByTrigger(string $guildId, string $trigger): ?array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM AutoReplyRule WHERE guildId = ? AND trigger = ? LIMIT 1");
    $stmt->execute([$guildId, $trigger]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function saveAutoReplyRule(string $guildId, array $data): void {
    global $pdo;
    $now = gmdate('c');
    $id = (string)($data['id'] ?? '');

    if ($id !== '') {
        $stmt = $pdo->prepare("UPDATE AutoReplyRule SET trigger=?, response=?, matchType=?, enabled=?, priority=?, channelId=?, updatedAt=?
            WHERE guildId = ? AND id = ?");
        $stmt->execute([
            $data['trigger'], $data['response'], $data['matchType'],
            (int)($data['enabled'] ?? 1), (int)($data['priority'] ?? 0),
            $data['channelId'] ?: null, $now, $guildId, $id,
        ]);
        return;
    }

    $stmt = $pdo->prepare("INSERT INTO AutoReplyRule
        (id, guildId, trigger, response, matchType, enabled, priority, channelId, uses, createdBy, createdAt, updatedAt)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
    $stmt->execute([
        uuid4(), $guildId, $data['trigger'], $data['response'], $data['matchType'],
        (int)($data['enabled'] ?? 1), (int)($data['priority'] ?? 0),
        $data['channelId'] ?: null, 0, $data['createdBy'] ?? 'Panel', $now, $now,
    ]);
}

function deleteAutoReplyRule(string $guildId, string $id): int {
    global $pdo;
    $stmt = $pdo->prepare("DELETE FROM AutoReplyRule WHERE guildId = ? AND id = ?");
    $stmt->execute([$guildId, $id]);
    return $stmt->rowCount();
}

function toggleAutoReplyRule(string $guildId, string $id, int $enabled): int {
    global $pdo;
    $stmt = $pdo->prepare("UPDATE AutoReplyRule SET enabled = ?, updatedAt = ? WHERE guildId = ? AND id = ?");
    $stmt->execute([$enabled ? 1 : 0, gmdate('c'), $guildId, $id]);
    return $stmt->rowCount();
}

function getAutoReplyStats(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT COUNT(*) AS total,
        COALESCE(SUM(enabled),0) AS active,
        COALESCE(SUM(uses),0) AS uses FROM AutoReplyRule WHERE guildId = ?");
    $stmt->execute([$guildId]);
    return $stmt->fetch() ?: ['total' => 0, 'active' => 0, 'uses' => 0];
}

// ---------------- Yeni sistem ayarları (Rimuru uyumu / gelişmiş) ----------------

function getLevelConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM LevelConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'enabled'=>1,'logChannelId'=>null,'announce'=>1];
    }
    $row['enabled'] = (int)($row['enabled'] ?? 1);
    $row['announce'] = (int)($row['announce'] ?? 1);
    return $row;
}

function saveLevelConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO LevelConfig (id,guildId,enabled,logChannelId,announce,updatedAt)
        VALUES (?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, logChannelId=excluded.logChannelId, announce=excluded.announce, updatedAt=excluded.updatedAt");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['enabled'] ?? 1),
        $data['logChannelId'] ?: null,
        (int)($data['announce'] ?? 1),
        gmdate('c')
    ]);
}

function getWarnConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM WarnConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'enabled'=>1,'limit'=>3,'action'=>'mute','muteMinutes'=>60,'logChannelId'=>null];
    }
    $row['enabled'] = (int)($row['enabled'] ?? 1);
    $row['limit'] = (int)($row['limit'] ?? 3);
    $row['muteMinutes'] = (int)($row['muteMinutes'] ?? 60);
    return $row;
}

function saveWarnConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO WarnConfig (id,guildId,enabled,limit,action,muteMinutes,logChannelId,updatedAt)
        VALUES (?,?,?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, limit=excluded.limit, action=excluded.action, muteMinutes=excluded.muteMinutes, logChannelId=excluded.logChannelId, updatedAt=excluded.updatedAt");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['enabled'] ?? 1),
        max(1, min(50, (int)($data['limit'] ?? 3))),
        $data['action'] ?? 'mute',
        max(1, min(40320, (int)($data['muteMinutes'] ?? 60))),
        $data['logChannelId'] ?: null,
        gmdate('c')
    ]);
}

function getRegisterConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM RegisterConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'enabled'=>0,'channelId'=>null,'staffRoleId'=>null,'maleRoleId'=>null,'femaleRoleId'=>null,'userRoleId'=>null,'unregisteredRoleId'=>null,'unregisteredName'=>null,'logChannelId'=>null,'welcomeMessage'=>null,'tag'=>null];
    }
    $row['enabled'] = (int)($row['enabled'] ?? 0);
    return $row;
}

function saveRegisterConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO RegisterConfig (id,guildId,enabled,channelId,staffRoleId,maleRoleId,femaleRoleId,userRoleId,unregisteredRoleId,unregisteredName,logChannelId,welcomeMessage,tag,updatedAt)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, channelId=excluded.channelId, staffRoleId=excluded.staffRoleId, maleRoleId=excluded.maleRoleId, femaleRoleId=excluded.femaleRoleId, userRoleId=excluded.userRoleId, unregisteredRoleId=excluded.unregisteredRoleId, unregisteredName=excluded.unregisteredName, logChannelId=excluded.logChannelId, welcomeMessage=excluded.welcomeMessage, tag=excluded.tag, updatedAt=excluded.updatedAt");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['enabled'] ?? 0),
        $data['channelId'] ?: null,
        $data['staffRoleId'] ?: null,
        $data['maleRoleId'] ?: null,
        $data['femaleRoleId'] ?: null,
        $data['userRoleId'] ?: null,
        $data['unregisteredRoleId'] ?: null,
        $data['unregisteredName'] ?: null,
        $data['logChannelId'] ?: null,
        $data['welcomeMessage'] ?: null,
        $data['tag'] ?: null,
        gmdate('c')
    ]);
}

function getAccountGuardConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM AccountGuardConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'enabled'=>0,'minAgeDays'=>7,'action'=>'kick','logChannelId'=>null];
    }
    $row['enabled'] = (int)($row['enabled'] ?? 0);
    $row['minAgeDays'] = (int)($row['minAgeDays'] ?? 7);
    return $row;
}

function saveAccountGuardConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO AccountGuardConfig (id,guildId,enabled,minAgeDays,action,logChannelId,updatedAt)
        VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, minAgeDays=excluded.minAgeDays, action=excluded.action, logChannelId=excluded.logChannelId, updatedAt=excluded.updatedAt");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['enabled'] ?? 0),
        max(0, min(3650, (int)($data['minAgeDays'] ?? 7))),
        $data['action'] ?? 'kick',
        $data['logChannelId'] ?: null,
        gmdate('c')
    ]);
}

function getWelcomeConfigFull(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM WelcomeConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'enabled'=>0,'channelId'=>null,'leaveChannelId'=>null,'welcomeMessage'=>'Hoş geldin {user}! 🎉','leaveMessage'=>'{user} ayrıldı. 👋','autoTag'=>null,'autoRoleId'=>null,'tagChannelId'=>null];
    }
    $row['enabled'] = (int)($row['enabled'] ?? 0);
    return $row;
}

function saveWelcomeConfigFull(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO WelcomeConfig (id,guildId,enabled,channelId,leaveChannelId,welcomeMessage,leaveMessage,autoTag,autoRoleId,tagChannelId)
        VALUES (?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, channelId=excluded.channelId, leaveChannelId=excluded.leaveChannelId, welcomeMessage=excluded.welcomeMessage, leaveMessage=excluded.leaveMessage, autoTag=excluded.autoTag, autoRoleId=excluded.autoRoleId, tagChannelId=excluded.tagChannelId");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['enabled'] ?? 0),
        $data['channelId'] ?: null,
        $data['leaveChannelId'] ?: null,
        $data['welcomeMessage'] ?? 'Hoş geldin {user}! 🎉',
        $data['leaveMessage'] ?? '{user} ayrıldı. 👋',
        $data['autoTag'] ?: null,
        $data['autoRoleId'] ?: null,
        $data['tagChannelId'] ?: null,
    ]);
}

function getFilterConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM FilterConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'badWordEnabled'=>0,'adEnabled'=>0,'capsEnabled'=>0,'bannedWords'=>'[]','whitelist'=>'[]','action'=>'delete','mediaChannels'=>'[]'];
    }
    $row['badWordEnabled'] = (int)($row['badWordEnabled'] ?? 0);
    $row['adEnabled'] = (int)($row['adEnabled'] ?? 0);
    $row['capsEnabled'] = (int)($row['capsEnabled'] ?? 0);
    return $row;
}

function saveFilterConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO FilterConfig (id,guildId,badWordEnabled,adEnabled,capsEnabled,bannedWords,whitelist,action,mediaChannels)
        VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET badWordEnabled=excluded.badWordEnabled, adEnabled=excluded.adEnabled, capsEnabled=excluded.capsEnabled, bannedWords=excluded.bannedWords, whitelist=excluded.whitelist, action=excluded.action, mediaChannels=excluded.mediaChannels");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['badWordEnabled'] ?? 0),
        (int)($data['adEnabled'] ?? 0),
        (int)($data['capsEnabled'] ?? 0),
        $data['bannedWords'] ?? '[]',
        $data['whitelist'] ?? '[]',
        $data['action'] ?? 'delete',
        $data['mediaChannels'] ?? '[]',
    ]);
}

// ---------------- Davet Takibi ----------------

function getInviteTrackerConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM InviteTrackerConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'enabled'=>0,'logChannelId'=>null];
    }
    $row['enabled'] = (int)($row['enabled'] ?? 0);
    return $row;
}

function saveInviteTrackerConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO InviteTrackerConfig (id,guildId,enabled,logChannelId,updatedAt)
        VALUES (?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, logChannelId=excluded.logChannelId, updatedAt=excluded.updatedAt");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['enabled'] ?? 0),
        $data['logChannelId'] ?: null,
        gmdate('c')
    ]);
}

function getInviteStats(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN active=1 THEN 1 ELSE 0 END) AS active, SUM(CASE WHEN active=0 THEN 1 ELSE 0 END) AS left_count, SUM(CASE WHEN isFake=1 THEN 1 ELSE 0 END) AS fake FROM InviteJoin WHERE guildId = ?");
    $stmt->execute([$guildId]);
    return $stmt->fetch() ?: ['total'=>0,'active'=>0,'left_count'=>0,'fake'=>0];
}

function getTopInviters(string $guildId, int $limit = 20): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT inviterId, inviterName,
        COUNT(*) AS total,
        SUM(CASE WHEN active=1 THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN active=0 THEN 1 ELSE 0 END) AS left_count,
        SUM(CASE WHEN isFake=1 THEN 1 ELSE 0 END) AS fake
        FROM InviteJoin WHERE guildId = ? AND inviterId IS NOT NULL AND inviterId != ''
        GROUP BY inviterId, inviterName ORDER BY active DESC, total DESC LIMIT " . (int)$limit);
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function getRecentInviteJoins(string $guildId, int $limit = 30): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM InviteJoin WHERE guildId = ? ORDER BY joinedAt DESC LIMIT " . (int)$limit);
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

// ---------------- Tepki Rol ----------------

function getReactionRoles(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM ReactionRole WHERE guildId = ? ORDER BY createdAt DESC");
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function saveReactionRole(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO ReactionRole (id,guildId,channelId,messageId,emoji,roleId,mode,createdBy,createdAt)
        VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(guildId,messageId,emoji) DO UPDATE SET channelId=excluded.channelId, roleId=excluded.roleId, mode=excluded.mode");
    $stmt->execute([
        uuid4(), $guildId,
        $data['channelId'], $data['messageId'], $data['emoji'], $data['roleId'],
        $data['mode'] ?? 'toggle', $data['createdBy'] ?? 'Panel', gmdate('c')
    ]);
}

function deleteReactionRole(string $guildId, string $id): int {
    global $pdo;
    $stmt = $pdo->prepare("DELETE FROM ReactionRole WHERE guildId = ? AND id = ?");
    $stmt->execute([$guildId, $id]);
    return $stmt->rowCount();
}

// ---------------- Starboard ----------------

function getStarboardConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM StarboardConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'enabled'=>0,'channelId'=>null,'threshold'=>3,'emoji'=>'⭐','selfStar'=>0];
    }
    $row['enabled'] = (int)($row['enabled'] ?? 0);
    $row['threshold'] = (int)($row['threshold'] ?? 3);
    $row['selfStar'] = (int)($row['selfStar'] ?? 0);
    return $row;
}

function saveStarboardConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO StarboardConfig (id,guildId,enabled,channelId,threshold,emoji,selfStar,updatedAt)
        VALUES (?,?,?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, channelId=excluded.channelId, threshold=excluded.threshold, emoji=excluded.emoji, selfStar=excluded.selfStar, updatedAt=excluded.updatedAt");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['enabled'] ?? 0),
        $data['channelId'] ?: null,
        max(1, min(50, (int)($data['threshold'] ?? 3))),
        $data['emoji'] ?: '⭐',
        (int)($data['selfStar'] ?? 0),
        gmdate('c')
    ]);
}

function getStarboardEntries(string $guildId, int $limit = 30): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM StarboardEntry WHERE guildId = ? ORDER BY starCount DESC, updatedAt DESC LIMIT " . (int)$limit);
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

// ---------------- Hatırlatıcılar ----------------

function getReminders(string $guildId, bool $pendingOnly = false, int $limit = 100): array {
    global $pdo;
    $sql = "SELECT * FROM Reminder WHERE (guildId = ? OR guildId IS NULL)";
    if ($pendingOnly) $sql .= " AND delivered = 0";
    $sql .= " ORDER BY delivered ASC, remindAt ASC LIMIT " . (int)$limit;
    $stmt = $pdo->prepare($sql);
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function deleteReminder(string $id): int {
    global $pdo;
    $stmt = $pdo->prepare("DELETE FROM Reminder WHERE id = ?");
    $stmt->execute([$id]);
    return $stmt->rowCount();
}

// ---------------- Doğrulama ----------------

function getVerificationConfig(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM VerificationConfig WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $row = $stmt->fetch();
    if (!$row) {
        $row = ['guildId'=>$guildId,'enabled'=>0,'channelId'=>null,'messageId'=>null,'roleId'=>null,'title'=>'Doğrulama','description'=>'Sunucuya erişmek için aşağıdaki butona basarak kendinizi doğrulayın.','buttonLabel'=>'Doğrula','logChannelId'=>null];
    }
    $row['enabled'] = (int)($row['enabled'] ?? 0);
    return $row;
}

function saveVerificationConfig(string $guildId, array $data): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO VerificationConfig (id,guildId,enabled,channelId,messageId,roleId,title,description,buttonLabel,logChannelId,updatedAt)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(guildId) DO UPDATE SET enabled=excluded.enabled, channelId=excluded.channelId, messageId=excluded.messageId, roleId=excluded.roleId, title=excluded.title, description=excluded.description, buttonLabel=excluded.buttonLabel, logChannelId=excluded.logChannelId, updatedAt=excluded.updatedAt");
    $stmt->execute([
        uuid4(), $guildId,
        (int)($data['enabled'] ?? 0),
        $data['channelId'] ?: null,
        $data['messageId'] ?: null,
        $data['roleId'] ?: null,
        $data['title'] ?? 'Doğrulama',
        $data['description'] ?? 'Sunucuya erişmek için aşağıdaki butona basarak kendinizi doğrulayın.',
        $data['buttonLabel'] ?? 'Doğrula',
        $data['logChannelId'] ?: null,
        gmdate('c')
    ]);
}

// ---------------- Komut Ayarları ----------------

function getCommandSettings(string $guildId): array {
    global $pdo;
    $stmt = $pdo->prepare("SELECT commandName, enabled FROM CommandSetting WHERE guildId = ?");
    $stmt->execute([$guildId]);
    $rows = $stmt->fetchAll();
    $map = [];
    foreach ($rows as $r) { $map[$r['commandName']] = (int)$r['enabled']; }
    return $map;
}

function setCommandSetting(string $guildId, string $commandName, bool $enabled): void {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO CommandSetting (id,guildId,commandName,enabled,updatedAt)
        VALUES (?,?,?,?,?)
        ON CONFLICT(guildId,commandName) DO UPDATE SET enabled=excluded.enabled, updatedAt=excluded.updatedAt");
    $stmt->execute([uuid4(), $guildId, $commandName, $enabled ? 1 : 0, gmdate('c')]);
}

function setManyCommandSettings(string $guildId, array $settings): void {
    global $pdo;
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("INSERT INTO CommandSetting (id,guildId,commandName,enabled,updatedAt)
            VALUES (?,?,?,?,?)
            ON CONFLICT(guildId,commandName) DO UPDATE SET enabled=excluded.enabled, updatedAt=excluded.updatedAt");
        $now = gmdate('c');
        foreach ($settings as $name => $enabled) {
            $stmt->execute([uuid4(), $guildId, $name, $enabled ? 1 : 0, $now]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

// ---------------- Genişletilmiş Log Görüntüleyici ----------------

function getAuditLogs(string $guildId, string $type, int $limit = 50, int $offset = 0): array {
    global $pdo;
    $tables = [
        'command' => ['table' => 'CommandLog', 'order' => 'executedAt'],
        'message' => ['table' => 'MessageLog', 'order' => 'createdAt'],
        'member'  => ['table' => 'MemberLog',  'order' => 'createdAt'],
        'role'    => ['table' => 'RoleLog',    'order' => 'createdAt'],
        'channel' => ['table' => 'ChannelLog', 'order' => 'createdAt'],
        'guild'   => ['table' => 'GuildLog',   'order' => 'createdAt'],
        'case'    => ['table' => '"Case"',     'order' => 'createdAt'],
        'warning' => ['table' => 'Warning',    'order' => 'createdAt'],
        'voice'   => ['table' => 'VoiceLog',   'order' => 'createdAt'],
    ];
    if (!isset($tables[$type])) $type = 'command';
    $t = $tables[$type]['table'];
    $o = $tables[$type]['order'];
    $sql = "SELECT * FROM $t WHERE guildId = ? ORDER BY $o DESC LIMIT " . (int)$limit . " OFFSET " . (int)$offset;
    $stmt = $pdo->prepare($sql);
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

function countAuditLogs(string $guildId, string $type): int {
    global $pdo;
    $tables = [
        'command' => 'CommandLog', 'message' => 'MessageLog', 'member' => 'MemberLog',
        'role' => 'RoleLog', 'channel' => 'ChannelLog', 'guild' => 'GuildLog',
        'case' => '"Case"', 'warning' => 'Warning', 'voice' => 'VoiceLog',
    ];
    if (!isset($tables[$type])) $type = 'command';
    $t = $tables[$type];
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM $t WHERE guildId = ?");
    $stmt->execute([$guildId]);
    return (int)$stmt->fetchColumn();
}
