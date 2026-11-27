/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder, VoiceChannel, ChannelType } from 'discord.js';
import {
  play as playTrack,
  stop as stopMusic,
  skip as skipMusic,
  pause as pauseMusic,
  resume as resumeMusic,
  setVolume,
  getQueueInfo,
  setLoopMode,
  shuffleQueue,
  removeTrack,
  clearQueueTracks,
  getNowPlaying,
  LoopMode
} from '../../music/player';

function needVoice(message: Message): VoiceChannel | null {
  const channel = message.member?.voice.channel;
  if (!channel || channel.type !== ChannelType.GuildVoice) {
    message.reply('🎧 Önce bir ses kanalına katılmalısın.').catch(() => {});
    return null;
  }
  return channel as VoiceChannel;
}

function fmtDur(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const playCmd = {
  name: 'play',
  description: 'YouTube bağlantısı/çalma listesi veya şarkı adıyla müzik çalar',
  usage: '.play <şarkı adı / URL / playlist URL>',
  category: 'music',
  roleCategory: 'USER',
  permissions: ['Connect', 'Speak'],
  execute: async (message: Message, args: string[]) => {
    const channel = needVoice(message);
    if (!channel) return;
    if (!args.length) return message.reply('Bir şarkı adı veya bağlantı belirtmelisin.');
    await playTrack(message.member!, channel, args.join(' '), message.channel);
  }
};

export const stopCmd = {
  name: 'stop',
  description: 'Müziği durdurur ve kuyruğu temizler',
  usage: '.stop',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    if (!needVoice(message)) return;
    await message.reply(stopMusic(message.guildId!) ? '⏹️ Müzik durduruldu ve kuyruk temizlendi.' : 'Çalan bir müzik yok.');
  }
};

export const skipCmd = {
  name: 'skip',
  description: 'Sonraki parçaya geçer',
  usage: '.skip',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    if (!needVoice(message)) return;
    await message.reply(skipMusic(message.guildId!) ? '⏭️ Sonraki parçaya geçildi.' : 'Çalan bir parça yok.');
  }
};

export const pauseCmd = {
  name: 'pause',
  description: 'Müziği duraklatır',
  usage: '.pause',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    if (!needVoice(message)) return;
    await message.reply(pauseMusic(message.guildId!) ? '⏸️ Duraklatıldı.' : 'Duraklatılacak parça yok.');
  }
};

export const resumeCmd = {
  name: 'resume',
  description: 'Duraklatılan müziği sürdürür',
  usage: '.resume',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    if (!needVoice(message)) return;
    await message.reply(resumeMusic(message.guildId!) ? '▶️ Devam ediliyor.' : 'Duraklatılmış parça yok.');
  }
};

export const queueCmd = {
  name: 'kuyruk',
  description: 'Müzik kuyruğunu gösterir',
  usage: '.kuyruk',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const info = getQueueInfo(message.guildId!);
    if (!info.current && info.tracks.length === 0) {
      return message.reply('🎵 Şu anda çalan parça veya kuyruk yok.');
    }
    const lines = info.tracks.slice(0, 10).map((t: any, i: number) => {
      const d = fmtDur(t.durationInSec);
      return `**${i + 1}.** ${t.title}${d ? ` \`${d}\`` : ''} — <@${t.requestedBy}>`;
    });
    const more = info.tracks.length > 10 ? `\n… ve ${info.tracks.length - 10} parça daha` : '';
    const loopLabel = info.loop === 'track' ? 'Parça' : info.loop === 'queue' ? 'Kuyruk' : 'Kapalı';
    const curDur = fmtDur((info.current as any)?.durationInSec);
    const embed = new EmbedBuilder()
      .setTitle('🎵 Müzik Kuyruğu')
      .setDescription([
        `**Şimdi:** ${info.current?.title || 'Yok'}${curDur ? ` \`${curDur}\`` : ''}`,
        `**Durum:** ${info.paused ? 'Duraklatıldı' : 'Çalıyor'} · **Ses:** %${info.volume} · **Döngü:** ${loopLabel}`,
        '',
        lines.length ? lines.join('\n') + more : 'Kuyruk boş.'
      ].join('\n'))
      .setColor(0xE67E22);
    await message.reply({ embeds: [embed] });
  }
};

export const volumeCmd = {
  name: 'volume',
  description: 'Müzik ses seviyesini ayarlar (0-100)',
  usage: '.volume <0-100>',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    if (!needVoice(message)) return;
    const value = parseInt(args[0], 10);
    if (isNaN(value) || value < 0 || value > 100) return message.reply('0 ile 100 arasında bir değer belirtmelisin. Örnek: `.volume 70`');
    const applied = setVolume(message.guildId!, value);
    await message.reply(applied === null ? 'Çalan bir müzik yok.' : `🔊 Ses seviyesi **%${applied}** olarak ayarlandı.`);
  }
};

export const nowPlayingCmd = {
  name: 'nowplaying',
  description: 'Şu anda çalan parçayı gösterir',
  usage: '.nowplaying',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const np = getNowPlaying(message.guildId!);
    if (!np) return message.reply('Şu anda çalan bir parça yok.');
    const d = fmtDur(np.track.durationInSec);
    const loopLabel = np.loop === 'track' ? 'Parça' : np.loop === 'queue' ? 'Kuyruk' : 'Kapalı';
    const embed = new EmbedBuilder()
      .setTitle('🎶 Şimdi Çalıyor')
      .setDescription(`**${np.track.title}**${d ? ` \`${d}\`` : ''}\nİsteyen: <@${np.track.requestedBy}>`)
      .addFields(
        { name: 'Durum', value: np.paused ? '⏸️ Duraklatıldı' : '▶️ Çalıyor', inline: true },
        { name: 'Ses', value: `%${np.volume}`, inline: true },
        { name: 'Döngü', value: loopLabel, inline: true },
        { name: 'Kuyruk', value: `${np.queueLength} parça`, inline: true }
      )
      .setColor(0x1DB954);
    if (np.track.thumbnail) embed.setThumbnail(np.track.thumbnail);
    if (np.track.url) embed.setURL(np.track.url);
    await message.reply({ embeds: [embed] });
  }
};

export const loopCmd = {
  name: 'loop',
  description: 'Döngü modunu ayarlar (kapalı/parça/kuyruk)',
  usage: '.loop <off|track|queue|parça|kuyruk|kapat>',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    if (!needVoice(message)) return;
    const raw = (args[0] || '').toLowerCase();
    let mode: LoopMode | null = null;
    if (['off', 'kapat', 'kapalı', 'kapali', '0'].includes(raw)) mode = 'off';
    else if (['track', 'parça', 'parca', 'song', 'şarkı', 'sarki', '1'].includes(raw)) mode = 'track';
    else if (['queue', 'kuyruk', 'all', 'hepsi', '2'].includes(raw)) mode = 'queue';
    if (!mode) return message.reply('Kullanım: `.loop off|track|queue` (veya kapat/parça/kuyruk)');
    const applied = setLoopMode(message.guildId!, mode);
    if (!applied) return message.reply('Aktif bir müzik oturumu yok.');
    const label = applied === 'track' ? '🔂 Parça döngüsü açıldı.' : applied === 'queue' ? '🔁 Kuyruk döngüsü açıldı.' : '➡️ Döngü kapatıldı.';
    await message.reply(label);
  }
};

export const shuffleCmd = {
  name: 'shuffle',
  description: 'Kuyruktaki parçaları karıştırır',
  usage: '.shuffle',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    if (!needVoice(message)) return;
    const ok = shuffleQueue(message.guildId!);
    await message.reply(ok ? '🔀 Kuyruk karıştırıldı.' : 'Karıştırmak için kuyrukta en az 2 parça olmalı.');
  }
};

export const removeCmd = {
  name: 'remove',
  description: 'Kuyruktan belirtilen sıradaki parçayı kaldırır',
  usage: '.remove <sıra>',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    if (!needVoice(message)) return;
    const idx = parseInt(args[0], 10);
    if (!idx || idx < 1) return message.reply('Kaldırılacak parçanın sıra numarasını belirtmelisin. Örnek: `.remove 2`');
    const removed = removeTrack(message.guildId!, idx);
    await message.reply(removed ? `🗑️ Kuyruktan kaldırıldı: **${removed.title}**` : 'Belirtilen sırada parça bulunamadı.');
  }
};

export const clearQueueCmd = {
  name: 'clearqueue',
  description: 'Müzik kuyruğunu temizler (çalan parça devam eder)',
  usage: '.clearqueue',
  category: 'music',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    if (!needVoice(message)) return;
    const count = clearQueueTracks(message.guildId!);
    await message.reply(count > 0 ? `🧹 Kuyruktan **${count}** parça temizlendi.` : 'Kuyruk zaten boş.');
  }
};
