# ASPHODEL — MicUp Yönetim Botu

> **ASPHODEL** resmi projesi · **Designed By STA** · Bu depoda gerçek token veya şifre bulunmaz.

MicUp için hazırlanmış yönetim botu ve PHP web paneli. TypeScript + discord.js v14 (MicUp REST/gateway üzerine yönlendirilmiş), Prisma/SQLite ve PHP panel kullanır.

**Discord botu değildir.** Discord API'sine bağlanılmaz; `discord.js` istemcisi `https://micup.gg/api` ve `https://micup.gg/gateway` adreslerine yönlendirilmiştir. Ses LiveKit hattıyla (`ffmpeg → PCM → @livekit/rtc-node`) çalışır.

---

## Özellikler

- **Moderasyon:** ban, kick, warn, mute, clear, slowmode, timeout, kanal kilitle/aç ve snipe
- **Guard:** URL, kanal, rol, bot, webhook, emoji korumaları; anti-spam ve anti-raid
- **Filtreler:** küfür, reklam/link, caps, yasaklı kelime
- **Seviye, ekonomi, oyunlar, market/envanter, özel oda**
- **Ticket, çekiliş, oylama, öneri:** buton ve modal tabanlı paneller
- **Müzik:** MicUp/LiveKit ses hattı, kuyruk ve filtreler
- **Web panel:** dashboard, komutlar, loglar, sıralamalar, üyeler, roller, guard ve ayarlar
- 139 benzersiz komut / 252 alias; prefix varsayılan `.` (`.setprefix` ile değişir)

---

## Gereksinimler

- Node.js **18+**
- npm
- PHP (PDO SQLite eklentisi etkin olmalı)
- MicUp uygulaması ve bot token'ı
- Müzik için `ffmpeg` ve yerel `bin/yt-dlp` (GitHub sürümünde ikili dahil değildir)

---

## Kurulum

```bash
git clone https://github.com/M43X/asphodel-yonetim-public.git
cd asphodel-yonetim-public
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
npm run build
npm run start:direct
```

Paneli ayrı başlatmak için:

```bash
bash ./start-panel.sh      # varsayılan http://0.0.0.0:8081
```

Örnek panel girişi: `admin` / `1234`. Bu değerler yalnızca yerel/test kullanımı içindir; canlı ortamda `.env` içinden değiştirin.

### `.env` ayarları

| Değişken | Açıklama |
|---|---|
| `MICUP_TOKEN` | MicUp bot token'ı (`DISCORD_TOKEN` geriye uyumlu olarak okunur). |
| `DISCORD_CLIENT_ID` | MicUp uygulama ID'si. |
| `GUILD_ID` | Varsayılan MicUp sunucu ID'si; boşsa ilk sunucu kullanılır. |
| `DATABASE_URL` | SQLite yolu (varsayılan `file:./database/ASPHODEL.db`). |
| `PANEL_USER` / `PANEL_PASS` | Web panel girişi. |
| `PANEL_HOST` / `PANEL_PORT` | Panel dinleme adresi/portu (varsayılan `0.0.0.0:8081`). |

Bot ve panel aynı SQLite dosyasını kullanır; değişiklikler anında yansır.

---

## MicUp için portal ayarları

1. **Davet:** `https://micup.gg/oauth2/authorize?client_id=UYGULAMA_ID&scope=bot&permissions=3169280`
2. **Niyetler:** Prefix komutları mesaj içeriği okuduğu için **Message Content** niyetini açın. Kapalı kalırsa gateway `Used disallowed intents` (4014) verir. GuildMembers/Presence gibi ek niyetler bot tarafından kullanılmaz.
3. **Ses:** Discord ses protokolü yoktur; `discord.js` REST/gateway adresleri MicUp'a yönlendirilmiştir.
4. **Webhook:** Webhook kurulumu kimlik + token ile yapılır; Discord adresleri kullanılmaz.

Kodda `micup.gg` / `media.micup.gg` dışında sabit Discord API adresi bulunmaz; davet bağlantısı ve emoji URL'leri MicUp'a yönlendirilmiştir.

---

## PM2 / VDS

```bash
npm start          # bot + panel
npm run start:bot
npm run start:panel
npm run stop
npm run restart
```

`PANEL_HOST=0.0.0.0`, `PANEL_PORT=8081` ile panel `http://VDS_IP:8081` adresinde açılır. İnternete açacaksanız güçlü şifre ve reverse proxy/HTTPS kullanın; güvenlik duvarında 8081/TCP'yi açın.

---

## Komutlar

Tüm komutlar `.help` ile listelenir; detay `.help <komut>` şeklindedir. Prefix varsayılan `.` olup `.setprefix <prefix>` ile değiştirilebilir. Slash komutları yoktur; prefix komutları Message Content niyeti gerektirir.

---

## Notlar

- MicUp'ta anket/sahne kanalları/yapay etkinlikler gibi Discord API rotaları yoktur; oylama butonlarla yapıldığı için etkilenmez.
- Çekiliş ve oylama zamanlayıcıları bot açıkken 10 saniyede bir kontrol eder.
- Ses bağlantı kimliği (`connection_id`) gateway `raw` olaylarıyla takip edilir.
- `php-ext/` ikilileri ve `bin/yt-dlp` GitHub sürümünde dahil değildir; sisteminizdeki sürümleri kullanın.

---

## Proje yapısı

```text
asphodel-yonetim-public/
├─ src/bot/        # TypeScript bot kaynağı
├─ src/commands/   # komutlar
├─ src/events/     # gateway olayları
├─ panel/          # PHP web paneli
├─ prisma/         # şema ve SQLite
├─ dist/           # derlenmiş çıktı (depoda yok)
└─ ecosystem.config.js
```

---

## Güvenlik

Sırlar için [SECURITY.md](./SECURITY.md) dosyasına bakın. `.env`, `dist/`, `node_modules/` ve veritabanı dosyaları `.gitignore` ile dışlanmıştır.

## Lisans

MIT — bkz. [LICENSE](./LICENSE).

---

© 2026 ASPHODEL · **Designed By STA**
