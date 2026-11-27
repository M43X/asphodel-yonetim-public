/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

/* Yardımcı / Bilgi */
import { ping } from './lust/ping';
import { help } from './lust/help';
import { avatar } from './lust/avatar';
import { userinfo } from './lust/userinfo';
import { serverinfo } from './lust/serverinfo';
import { uptime } from './lust/uptime';
import { voicestats as sesistatistik } from './lust/voicestats';
import { eightball } from './lust/eightball';
import { roll } from './lust/roll';
import { cat } from './lust/cat';
import { hack } from './lust/hack';
import { afk } from './lust/afk';

/* Moderasyon / Yönetim */
import { ban } from './lust/ban';
import { kick } from './lust/kick';
import { warn } from './lust/warn';
import { mute } from './lust/mute';
import { unmute } from './lust/unmute';
import { clear } from './lust/clear';
import { slowmode } from './lust/slowmode';
import { guard } from './lust/guard';
import { autorole } from './lust/autorole';
import { logchannel } from './lust/logchannel';
import { setprefix } from './lust/setprefix';

/* Kayıt / Seviye */
import { kayit } from './lust/kayit';
import { kayitsiz } from './lust/kayitsiz';
import { uyeler } from './lust/uyeler';
import { referanslar } from './lust/referanslar';
import { istatistik } from './lust/istatistik';
import { referansOlustur } from './lust/referans-olustur';
import { rank } from './lust/rank';
import { leaderboard } from './lust/leaderboard';
import { leveladd } from './lust/leveladd';
import { levelreset } from './lust/levelreset';

/* Ekonomi (temel) */
import { balance } from './lust/balance';
import { daily } from './lust/daily';
import { work } from './lust/work';
import { transfer } from './lust/transfer';
import { addmoney } from './lust/addmoney';
import { economytop } from './lust/economytop';

/* Özel oda / Müzik */
import { oda } from './lust/oda';
import { odaAyar } from './lust/odaayar';
import { playCmd, stopCmd, skipCmd, pauseCmd, resumeCmd, queueCmd, volumeCmd, nowPlayingCmd, loopCmd, shuffleCmd, removeCmd, clearQueueCmd } from './lust/music';

/* Görsel */
import { wanted } from './envy/wanted';
import { jail } from './envy/jail';
import { blur } from './envy/blur';
import { triggered } from './envy/triggered';
import { deleteCmd } from './envy/delete';

/* Yeni sistemler */
import { coinflip, slot, roulette, dice, gamehistory } from '../features/games';
import { market, satinal, envanter, urunEkle, urunSil } from '../features/shop';
import { ekonomiAyar, ekonomiLog } from '../features/economy-settings';
import { ticketAyar, ticketKapat } from '../features/tickets';
import { cekilis, reroll } from '../features/giveaways';
import { oylama } from '../features/polls';
import { oneriAyar, oneri, oneriDurum } from '../features/suggestions';
import { snipe } from '../features/snipe';
import { filter } from '../features/filters';
import {
  karsilamaAyar, karsilamaMesaj, ayrilmaMesaj, otoTag, otoRolExtra, karsilamaDurum, etiketKanal, ayrilmaKanal
} from '../features/welcome';
import { rolAl, rolVer, rolOlustur, butonRol } from '../features/roles-extra';
import { customCommand } from '../features/customcommands';
import {
  unban, forceban, timeout, untimeout, banList, kilitle, kanalAciklama
} from '../features/moderation-extra';
import {
  askOlcer, randomAnime, randomManga, havaDurumu, dogrulukCesaret, say, davet
} from '../features/fun-extra';
import { durumRol, sonGorulme } from '../features/presence';
import {
  kullaniciAdlariniSifirla, isimDuzelt, eskiMesajSil, logGorunum, rolLog
} from '../features/admin-tools';
import { banner, sunucuBanner, sunucuPp, kurucuKim, yaz, emojiEkle, emojiCek, sayDetay, botIstatistik } from '../features/rimuru-extras';
import { levelSistemi, xpSil, levelSil, levelEkle } from '../features/level-extra';
import { warnAyar } from '../features/warn-config';
import { kayitSistemi, kayitSistemiKapat } from '../features/register';
import { hesapKoruma, fakeHesap } from '../features/account-guard';
import { sunucukur } from '../features/server-template';
import { davetTakip, davetler } from '../features/invite-tracker';
import { tepkiRol } from '../features/reaction-roles';
import { starboardAyar } from '../features/starboard';
import { hatirlat, hatirlaticilarim } from '../features/reminders';
import { dogrulama } from '../features/verification';

export const commands = new Map([
  /* Yardımcı */
  ['ping', ping], ['help', help], ['yardım', help], ['avatar', avatar], ['userinfo', userinfo],
  ['kullanıcıbilgi', userinfo], ['kullanici-bilgi', userinfo], ['kullanıcı-bilgi', userinfo],
  ['serverinfo', serverinfo], ['sunucubilgi', serverinfo], ['sunucu-bilgi', serverinfo],
  ['uptime', uptime], ['sesistatistik', sesistatistik],
  ['8ball', eightball], ['roll', roll], ['cat', cat], ['hack', hack], ['afk', afk],
  ['say', say], ['say-detay', sayDetay], ['saydetay', sayDetay],
  ['davet', davet], ['bot-istatistik', botIstatistik], ['botistatistik', botIstatistik],
  ['banner', banner], ['sunucubanner', sunucuBanner], ['sunucu-banner', sunucuBanner],
  ['sunucupp', sunucuPp], ['sunucu-pp', sunucuPp], ['kurucu', kurucuKim], ['kurucu-kim', kurucuKim], ['kurucukim', kurucuKim],
  ['yaz', yaz],
  ['son-görülme', sonGorulme], ['songorulme', sonGorulme], ['songörülme', sonGorulme],
  ['hatırlat', hatirlat], ['hatirlat', hatirlat], ['remind', hatirlat], ['reminder', hatirlat],
  ['hatırlatıcılarım', hatirlaticilarim], ['hatirlaticilarim', hatirlaticilarim], ['reminders', hatirlaticilarim],

  /* Moderasyon */
  ['ban', ban], ['kick', kick], ['warn', warn], ['uyarı', warn], ['warn-ayar', warnAyar], ['uyarı-ayar', warnAyar],
  ['mute', mute], ['unmute', unmute],
  ['hesap-koruma', hesapKoruma], ['fake-hesap', fakeHesap], ['fakehesap', fakeHesap],
  ['clear', clear], ['sil', clear], ['temizle', clear],
  ['slowmode', slowmode], ['yavaş-mod', slowmode], ['yavas-mod', slowmode],
  ['kilitle', kilitle], ['kanal-kilitle', kilitle], ['kanal-açıklama', kanalAciklama], ['kanal-aciklama', kanalAciklama],
  ['unban', unban], ['forceban', forceban], ['timeout', timeout], ['untimeout', untimeout],
  ['ban-list', banList], ['banlist', banList], ['snipe', snipe], ['filter', filter],
  ['emojiekle', emojiEkle], ['emoji-ekle', emojiEkle], ['emojiçek', emojiCek], ['emoji-çek', emojiCek],
  ['eski-mesaj-sil', eskiMesajSil], ['eskimesajsil', eskiMesajSil],

  /* Yönetim */
  ['guard', guard], ['autorole', autorole], ['logchannel', logchannel], ['mod-log', logchannel], ['setprefix', setprefix],
  ['sunucukur', sunucukur], ['sunucu-kur', sunucukur],
  ['karşılama-ayar', karsilamaAyar], ['giriş-çıkış', karsilamaAyar], ['giris-cikis', karsilamaAyar],
  ['karşılama-mesaj', karsilamaMesaj], ['giriş-çıkış-mesaj', karsilamaMesaj],
  ['ayrılma-mesaj', ayrilmaMesaj], ['ayrılma-kanal', ayrilmaKanal], ['ayrilma-kanal', ayrilmaKanal],
  ['etiket-kanal', etiketKanal], ['etiketkanal', etiketKanal],
  ['oto-tag', otoTag], ['oto-tag-kapat', otoTag], ['oto-rol', otoRolExtra], ['oto-rol-kapat', otoRolExtra],
  ['karşılama-durum', karsilamaDurum],
  ['kayıt-sistemi', kayitSistemi], ['kayit-sistemi', kayitSistemi], ['a-kayıt-sistemi', kayitSistemi], ['a-kayit-sistemi', kayitSistemi],
  ['kayıt-sistemi-kapat', kayitSistemiKapat], ['kayit-sistemi-kapat', kayitSistemiKapat],
  ['log-gorunum', logGorunum], ['log-görünüm', logGorunum],
  ['rol-log', rolLog], ['rollog', rolLog],
  ['durum-rol', durumRol], ['durumrol', durumRol],
  ['kullanıcıadlarınısıfırla', kullaniciAdlariniSifirla], ['kullaniciadlarinisifirla', kullaniciAdlariniSifirla],
  ['isim-düzelt', isimDuzelt], ['isim-duzelt', isimDuzelt],
  ['doğrulama', dogrulama], ['dogrulama', dogrulama], ['verify', dogrulama], ['verification', dogrulama],

  /* Kayıt / Seviye */
  ['kayıt', kayit], ['kayit', kayit], ['kayıtsız', kayitsiz], ['kayitsiz', kayitsiz], ['üyeler', uyeler], ['uyeler', uyeler],
  ['referanslar', referanslar], ['istatistik', istatistik],
  ['referans-olustur', referansOlustur], ['rank', rank], ['seviye', rank], ['level', rank],
  ['leaderboard', leaderboard], ['level-sıralaması', leaderboard], ['level-siralamasi', leaderboard], ['levelsiralamasi', leaderboard],
  ['leveladd', leveladd], ['xp-ekle', leveladd], ['level-xp-add', leveladd],
  ['xp-sil', xpSil], ['level-xp-remove', xpSil],
  ['level-ekle', levelEkle], ['level-ekle-seviye', levelEkle],
  ['level-sil', levelSil], ['level-remove', levelSil], ['level-kaldır', levelSil], ['level-kaldir', levelSil],
  ['levelreset', levelreset], ['level-sıfırla', levelreset], ['level-sifirla', levelreset],
  ['level-sistemi', levelSistemi],

  /* Roller */
  ['rol-al', rolAl], ['rol-ver', rolVer], ['rol-oluştur', rolOlustur], ['rol-olustur', rolOlustur], ['buton-rol', butonRol],
  ['tepki-rol', tepkiRol], ['tepkı-rol', tepkiRol], ['reaction-role', tepkiRol], ['reactionrole', tepkiRol],

  /* Ekonomi */
  ['bakiye', balance], ['daily', daily], ['work', work], ['transfer', transfer],
  ['addmoney', addmoney], ['economytop', economytop], ['ekonomi-ayar', ekonomiAyar],
  ['ekonomi-log', ekonomiLog],

  /* Kumar / Oyunlar */
  ['coinflip', coinflip], ['slot', slot], ['roulette', roulette], ['zar', dice],
  ['oyungeçmişi', gamehistory], ['oyungecmisi', gamehistory],

  /* Market */
  ['market', market], ['satinal', satinal], ['satınal', satinal], ['envanter', envanter],
  ['urun-ekle', urunEkle], ['urun-sil', urunSil],

  /* Topluluk */
  ['ticket-ayar', ticketAyar], ['ticket-kapat', ticketKapat],
  ['çekiliş', cekilis], ['cekilis', cekilis], ['reroll', reroll], ['oylama', oylama],
  ['oneri-ayar', oneriAyar], ['öneri-al', oneriAyar], ['oneri-al', oneriAyar],
  ['öneri', oneri], ['oneri', oneri], ['oneri-durum', oneriDurum],
  ['custom-command', customCommand],
  ['starboard', starboardAyar], ['yıldız-panosu', starboardAyar], ['yildiz-panosu', starboardAyar],
  ['davet-takip', davetTakip], ['davettakip', davetTakip], ['invite-tracker', davetTakip],
  ['davetler', davetler], ['invites', davetler], ['davetlerim', davetler],

  /* Özel oda */
  ['oda', oda], ['oda-ayar', odaAyar],

  /* Müzik */
  ['play', playCmd], ['çal', playCmd], ['cal', playCmd],
  ['stop', stopCmd], ['durdur', stopCmd],
  ['skip', skipCmd], ['atla', skipCmd], ['geç', skipCmd], ['gec', skipCmd],
  ['pause', pauseCmd], ['duraklat', pauseCmd],
  ['resume', resumeCmd], ['devam', resumeCmd],
  ['kuyruk', queueCmd], ['queue', queueCmd],
  ['volume', volumeCmd], ['ses', volumeCmd],
  ['nowplaying', nowPlayingCmd], ['np', nowPlayingCmd], ['şimdi', nowPlayingCmd], ['simdi', nowPlayingCmd], ['çalan', nowPlayingCmd], ['calan', nowPlayingCmd],
  ['loop', loopCmd], ['döngü', loopCmd], ['dongu', loopCmd], ['tekrar', loopCmd],
  ['shuffle', shuffleCmd], ['karıştır', shuffleCmd], ['karistir', shuffleCmd],
  ['remove', removeCmd], ['kaldır', removeCmd], ['kaldir', removeCmd], ['çıkar', removeCmd], ['cikar', removeCmd],
  ['clearqueue', clearQueueCmd], ['kuyruk-temizle', clearQueueCmd], ['kuyruktemizle', clearQueueCmd], ['temizle-kuyruk', clearQueueCmd],

  /* Eğlence */
  ['aşk-ölçer', askOlcer], ['ask-olcer', askOlcer], ['random-anime', randomAnime], ['random-manga', randomManga],
  ['hava-durumu', havaDurumu], ['doğruluk-cesaret', dogrulukCesaret], ['dogruluk-cesaret', dogrulukCesaret],

  /* Görsel */
  ['wanted', wanted], ['jail', jail], ['blur', blur], ['triggered', triggered], ['delete', deleteCmd]
] as any);

export const commandList = Array.from(commands.entries()).map(([name, cmd]: any) => ({
  name,
  description: cmd.description || '-',
  category: cmd.category || 'general',
  roleCategory: cmd.roleCategory || 'USER',
  usage: cmd.usage || `.${name}`
}));
