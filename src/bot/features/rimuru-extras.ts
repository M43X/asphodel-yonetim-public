/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder, PermissionFlagsBits, parseEmoji } from 'discord.js';

/** Kullanıcının profil bannerını gösterir. */
export const banner = {
  name: 'banner',
  description: 'Kullanıcının profil bannerını gösterir',
  usage: '.banner [@kullanıcı|id]',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const targetUser = message.mentions.users.first()
      || (args[0] ? await message.client.users.fetch(args[0]).catch(() => null) : null)
      || message.author;

    const fetched = await message.client.users.fetch(targetUser.id, { force: true }).catch(() => null);
    if (!fetched) return message.reply('❌ Kullanıcı bulunamadı.');
    const bannerUrl = fetched.bannerURL({ size: 1024 });
    if (!bannerUrl) return message.reply(`❌ **${fetched.tag}** kullanıcısının bir bannerı yok.`);

    const embed = new EmbedBuilder()
      .setTitle(`🖼️ ${fetched.tag} - Banner`)
      .setImage(bannerUrl)
      .setColor(0x5865F2)
      .setURL(bannerUrl);
    await message.reply({ embeds: [embed] });
  }
};

/** Sunucunun bannerını gösterir. */
export const sunucuBanner = {
  name: 'sunucubanner',
  description: 'Sunucunun bannerını gösterir',
  usage: '.sunucubanner',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const bannerUrl = message.guild?.bannerURL({ size: 1024 });
    if (!bannerUrl) return message.reply('❌ Bu sunucunun bir bannerı yok.');
    const embed = new EmbedBuilder()
      .setTitle(`🖼️ ${message.guild?.name} - Sunucu Bannerı`)
      .setImage(bannerUrl)
      .setColor(0x5865F2)
      .setURL(bannerUrl);
    await message.reply({ embeds: [embed] });
  }
};

/** Sunucunun simgesini (profil fotoğrafını) gösterir. */
export const sunucuPp = {
  name: 'sunucupp',
  description: 'Sunucunun simgesini gösterir',
  usage: '.sunucupp',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const icon = message.guild?.iconURL({ size: 1024 });
    if (!icon) return message.reply('❌ Bu sunucunun bir simgesi yok.');
    const embed = new EmbedBuilder()
      .setTitle(`🖼️ ${message.guild?.name} - Sunucu Simgesi`)
      .setImage(icon)
      .setColor(0x5865F2)
      .setURL(icon);
    await message.reply({ embeds: [embed] });
  }
};

/** Sunucu kurucusunu gösterir. */
export const kurucuKim = {
  name: 'kurucu',
  description: 'Sunucunun kurucusunu gösterir',
  usage: '.kurucu',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const owner = await message.guild?.fetchOwner().catch(() => null);
    if (!owner) return message.reply('❌ Sunucu kurucusu bulunamadı.');
    const embed = new EmbedBuilder()
      .setTitle('👑 Sunucu Kurucusu')
      .setDescription(`Bu sunucunun kurucusu: ${owner} (**${owner.user.tag}**)`)
      .setThumbnail(owner.user.displayAvatarURL({ size: 256 }))
      .setColor(0xF1C40F)
      .setTimestamp();
    await message.reply({ embeds: [embed] });
  }
};

/** Botun belirtilen mesajı kanala göndermesini sağlar. */
export const yaz = {
  name: 'yaz',
  description: 'Botun belirttiğiniz mesajı kanala göndermesini sağlar',
  usage: '.yaz <mesaj>',
  category: 'utility',
  roleCategory: 'YONETIM',
  permissions: ['ManageMessages'],
  execute: async (message: Message, args: string[]) => {
    const text = args.join(' ').trim();
    if (!text) return message.reply('Kullanım: `.yaz <mesaj>`');
    await (message.channel as any).send({ content: text.slice(0, 2000), allowedMentions: { parse: [] } }).catch(() => {});
    await message.delete().catch(() => {});
  }
};

function parseEmojiInput(input: string): { name?: string; id?: string; animated?: boolean; url?: string } | null {
  const custom = parseEmoji(input);
  if (custom?.id) {
    const ext = custom.animated ? 'gif' : 'png';
    return { name: custom.name || 'emoji', id: custom.id, animated: !!custom.animated, url: `https://media.micup.gg/emojis/${custom.id}.${ext}` };
  }
  // URL desteği
  if (/^https?:\/\//i.test(input)) {
    return { url: input };
  }
  return null;
}

/** Sunucuya emoji ekler (özel emoji veya resim URL'si). */
export const emojiEkle = {
  name: 'emojiekle',
  description: 'Sunucuya emoji ekler',
  usage: '.emojiekle <emoji veya resimURL> [isim]',
  category: 'utility',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuildExpressions'],
  execute: async (message: Message, args: string[]) => {
    const input = args[0];
    if (!input) return message.reply('Kullanım: `.emojiekle <emoji veya resimURL> [isim]`');
    const parsed = parseEmojiInput(input);
    if (!parsed?.url) return message.reply('❌ Geçerli bir özel emoji veya resim URL\'si belirtmelisin.');

    const name = (args[1] || parsed.name || 'emoji').replace(/[^a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ]/g, '_').slice(0, 32) || 'emoji';
    try {
      const emoji = await message.guild?.emojis.create({ attachment: parsed.url, name });
      await message.reply(`✅ Emoji eklendi: ${emoji} (\`${emoji?.name}\`)`);
    } catch (e: any) {
      await message.reply(`❌ Emoji eklenemedi: ${e?.message || 'Bilinmeyen hata'} (dosya boyutu/format veya izinleri kontrol edin).`);
    }
  }
};

/** Başka sunucudaki emojiyi bu sunucuya kopyalar (tek emoji). */
export const emojiCek = {
  name: 'emojiçek',
  description: 'Belirtilen emojiyi bu sunucuya kopyalar',
  usage: '.emojiçek <emoji> [isim]',
  category: 'utility',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuildExpressions'],
  execute: async (message: Message, args: string[]) => {
    const input = args[0];
    if (!input) return message.reply('Kullanım: `.emojiçek <emoji> [isim]`');
    const parsed = parseEmojiInput(input);
    if (!parsed?.id || !parsed.url) return message.reply('❌ Kopyalamak için geçerli bir özel (custom) emoji belirtmelisin.');

    const name = (args[1] || parsed.name || 'emoji').replace(/[^a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ]/g, '_').slice(0, 32) || 'emoji';
    try {
      const emoji = await message.guild?.emojis.create({ attachment: parsed.url, name });
      await message.reply(`✅ Emoji kopyalandı: ${emoji} (\`${emoji?.name}\`)`);
    } catch (e: any) {
      await message.reply(`❌ Emoji kopyalanamadı: ${e?.message || 'Bilinmeyen hata'}.`);
    }
  }
};

/** Sunucuda kaç üye olduğunu ayrıntılı gösterir. */
export const sayDetay = {
  name: 'say-detay',
  description: 'Sunucu üye istatistiklerini ayrıntılı gösterir',
  usage: '.say-detay',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const guild = message.guild!;
    await guild.members.fetch().catch(() => {});
    const total = guild.memberCount;
    const humans = guild.members.cache.filter(m => !m.user.bot).size || Math.max(0, total - guild.members.cache.filter(m => m.user.bot).size);
    const bots = guild.members.cache.filter(m => m.user.bot).size;
    const online = guild.members.cache.filter(m => m.presence && m.presence.status !== 'offline').size;

    const embed = new EmbedBuilder()
      .setTitle(`📊 ${guild.name} - Üye İstatistikleri`)
      .addFields(
        { name: 'Toplam Üye', value: String(total), inline: true },
        { name: 'İnsan', value: String(humans), inline: true },
        { name: 'Bot', value: String(bots), inline: true },
        { name: 'Çevrimiçi (tahmini)', value: String(online), inline: true }
      )
      .setColor(0x2ECC71)
      .setTimestamp();
    await message.reply({ embeds: [embed] });
  }
};

/** Bot istatistiklerini gösterir. */
export const botIstatistik = {
  name: 'bot-istatistik',
  description: 'Botun istatistiklerini gösterir',
  usage: '.bot-istatistik',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const client = message.client;
    const uptimeSec = Math.floor((client.uptime || 0) / 1000);
    const d = Math.floor(uptimeSec / 86400);
    const h = Math.floor((uptimeSec % 86400) / 3600);
    const m = Math.floor((uptimeSec % 3600) / 60);
    const s = uptimeSec % 60;
    const uptime = `${d}g ${h}s ${m}dk ${s}sn`;
    const mem = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);

    const embed = new EmbedBuilder()
      .setTitle('🤖 Bot İstatistikleri')
      .addFields(
        { name: 'Sunucu', value: String(client.guilds.cache.size), inline: true },
        { name: 'Kullanıcı (önbellek)', value: String(client.users.cache.size), inline: true },
        { name: 'Kanal (önbellek)', value: String(client.channels.cache.size), inline: true },
        { name: 'Çalışma Süresi', value: uptime, inline: false },
        { name: 'Bellek Kullanımı', value: `${mem} MB`, inline: true },
        { name: 'Ping', value: `${Math.round(client.ws.ping)} ms`, inline: true }
      )
      .setColor(0x5865F2)
      .setTimestamp();
    await message.reply({ embeds: [embed] });
  }
};
