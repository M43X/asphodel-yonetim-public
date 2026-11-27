/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder, TextChannel, PermissionFlagsBits } from 'discord.js';
import { prisma } from '../../database/prisma';
import { clearGuildSettingsCache, getGuildSettings } from '../utils/helpers';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/* ---------------- 4) Toplu takma ad sıfırlama ---------------- */

export const kullaniciAdlariniSifirla = {
  name: 'kullanıcıadlarınısıfırla',
  description: 'Sunucudaki tüm üyelerin takma adlarını sıfırlar',
  usage: '.kullanıcıadlarınısıfırla onayla',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageNicknames'],
  execute: async (message: Message, args: string[]) => {
    if ((args[0] || '').toLocaleLowerCase('tr') !== 'onayla') {
      return message.reply('⚠️ Bu işlem sunucudaki **tüm üyelerin takma adlarını** sıfırlar. Onaylamak için: `.kullanıcıadlarınısıfırla onayla`');
    }

    const status = await message.reply('⏳ Takma adlar sıfırlanıyor, bu işlem biraz sürebilir...');
    const members = await message.guild!.members.fetch().catch(() => null);
    if (!members) return status.edit('❌ Üyeler alınamadı.').catch(() => {});

    let ok = 0, skip = 0, fail = 0;
    const me = message.guild!.members.me;

    for (const member of members.values()) {
      if (!member.nickname) { skip++; continue; }
      if (member.id === message.guild!.ownerId) { skip++; continue; }
      if (me && me.roles.highest.position <= member.roles.highest.position) { skip++; continue; }
      try {
        await member.setNickname(null, `Toplu takma ad sıfırlama: ${message.author.tag}`);
        ok++;
      } catch { fail++; }
      if ((ok + fail) % 10 === 0) await sleep(350);
    }

    await status.edit(`✅ Tamamlandı. Sıfırlanan: **${ok}**, Zaten yok/atlanmış: **${skip}**, Başarısız: **${fail}**`).catch(() => {});
  }
};

/* ---------------- 5) İsim düzeltme ---------------- */

function sanitizeName(input: string): string {
  // Kontrol karakterleri, zero-width, combining marks fazlalığı ve garip boşlukları temizle
  let s = input.normalize('NFKC');
  s = s.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, ''); // zero-width/bidi
  s = s.replace(/[\x00-\x1F\x7F]/g, ''); // kontrol
  // Aşırı combining (zalgo) işaretlerini sınırla
  s = s.replace(/([\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]){3,}/g, '$1$1');
  // Sadece okunabilir karakterler: harf, rakam, boşluk, temel noktalama ve yaygın semboller
  s = s.replace(/[^\p{L}\p{N}\p{Zs}._\-|!?'"\[\]()]/gu, '');
  s = s.replace(/\s+/g, ' ').trim();
  // Baştaki/sondaki noktalama karmaşasını azalt
  s = s.replace(/^[._\-|\s]+|[._\-|\s]+$/g, '').trim();
  if (s.length > 32) s = s.slice(0, 32).trim();
  return s;
}

export const isimDuzelt = {
  name: 'isim-düzelt',
  description: 'Kullanıcı adındaki bozuk karakterleri/biçimi düzeltir',
  usage: '.isim-düzelt @kullanıcı | .isim-düzelt tumu onayla',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageNicknames'],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const all = (args[0] || '').toLocaleLowerCase('tr') === 'tumu' || (args[0] || '').toLocaleLowerCase('tr') === 'tümü';

    if (all) {
      if ((args[1] || '').toLocaleLowerCase('tr') !== 'onayla') {
        return message.reply('⚠️ Tüm üyelerin takma adları düzenlenecek. Onaylamak için: `.isim-düzelt tumu onayla`');
      }
      const status = await message.reply('⏳ İsimler düzenleniyor...');
      const members = await message.guild!.members.fetch().catch(() => null);
      if (!members) return status.edit('❌ Üyeler alınamadı.').catch(() => {});
      let ok = 0, skip = 0, fail = 0;
      const me = message.guild!.members.me;
      for (const member of members.values()) {
        if (member.user.bot) { skip++; continue; }
        if (member.id === message.guild!.ownerId) { skip++; continue; }
        if (me && me.roles.highest.position <= member.roles.highest.position) { skip++; continue; }
        const base = member.nickname || member.user.username;
        const clean = sanitizeName(base);
        if (!clean || clean === base) { skip++; continue; }
        try { await member.setNickname(clean, `İsim düzeltme: ${message.author.tag}`); ok++; }
        catch { fail++; }
        if ((ok + fail) % 10 === 0) await sleep(350);
      }
      return status.edit(`✅ Tamamlandı. Düzeltilen: **${ok}**, Atlanan: **${skip}**, Başarısız: **${fail}**`).catch(() => {});
    }

    if (!target) return message.reply('Kullanım: `.isim-düzelt @kullanıcı` veya `.isim-düzelt tumu onayla`');
    const base = target.nickname || target.user.username;
    const clean = sanitizeName(base);
    if (!clean || clean === base) return message.reply(`ℹ️ **${target.user.tag}** için düzeltilecek bozuk karakter bulunamadı.`);
    try {
      await target.setNickname(clean, `İsim düzeltme: ${message.author.tag}`);
      await message.reply(`✅ **${target.user.tag}** ismi düzeltildi: \`${base}\` → \`${clean}\``);
    } catch {
      await message.reply('❌ İsim değiştirilemedi (yetki sırası veya izin sorunu olabilir).');
    }
  }
};

/* ---------------- 6) 14 günden eski mesajları silme ---------------- */

export const eskiMesajSil = {
  name: 'eski-mesaj-sil',
  description: '14 günden eski mesajları da silebilir (tek tek siler)',
  usage: '.eski-mesaj-sil [adet, varsayılan 100, maks 500]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ManageMessages'],
  execute: async (message: Message, args: string[]) => {
    const limit = Math.min(Math.max(parseInt(args[0], 10) || 100, 1), 500);
    const channel = message.channel as TextChannel;
    if (!channel?.isTextBased?.()) return;

    const status = await message.reply(`⏳ Son **${limit}** mesaj taranıyor ve 14 günden eskiler siliniyor...`);
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    let scanned = 0, deleted = 0, failed = 0;
    let lastId: string | undefined = message.id;

    try {
      while (scanned < limit) {
        const batchSize = Math.min(100, limit - scanned);
        const fetched = await channel.messages.fetch({ limit: batchSize, ...(lastId ? { before: lastId } : {}) }).catch(() => null);
        if (!fetched || fetched.size === 0) break;

        for (const msg of fetched.values()) {
          scanned++;
          lastId = msg.id;
          // Komut mesajını ve durum mesajını silme
          if (msg.id === message.id || msg.id === status.id) continue;
          if (msg.createdTimestamp >= cutoff) continue; // 14 günden yeni, bulkDelete ile halledilebilir; burada sadece eskileri hedefliyoruz
          if (msg.pinned) continue;
          try {
            await msg.delete();
            deleted++;
            await sleep(1100); // rate limit güvenliği
          } catch { failed++; }
          if (scanned >= limit) break;
        }
        if (fetched.size < batchSize) break;
      }
    } catch (e) {
      console.error('Eski mesaj silme hatası:', e);
    }

    const summary = `✅ Tamamlandı. Taranan: **${scanned}**, Silinen (14+ gün): **${deleted}**, Başarısız: **${failed}**.\nℹ️ 14 günden yeni mesajlar için \`.clear <adet>\` kullanabilirsiniz.`;
    await status.edit(summary).catch(() => {});
  }
};

/* ---------------- 7) Özel log görünümü + 3) Rol log kanalı ---------------- */

export const logGorunum = {
  name: 'log-gorunum',
  description: 'Log mesajlarının isim/avatar görünümünü özelleştirir (webhook)',
  usage: '.log-gorunum ayarla <isim> | <avatarURL> | .log-gorunum sifirla | .log-gorunum durum',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const sub = (args[0] || 'durum').toLocaleLowerCase('tr');
    const guildId = message.guildId!;

    if (sub === 'sifirla' || sub === 'sıfırla' || sub === 'off') {
      await prisma.guild.update({
        where: { guildId },
        data: { logDisplayName: null, logDisplayAvatar: null, logWebhookId: null, logWebhookToken: null }
      });
      clearGuildSettingsCache(guildId);
      return message.reply('✅ Özel log görünümü sıfırlandı. Loglar artık bot hesabı üzerinden gönderilecek.');
    }

    if (sub === 'ayarla' || sub === 'set') {
      const rest = args.slice(1).join(' ').trim();
      // "isim | avatarURL" formatı
      const parts = rest.split('|').map(p => p.trim());
      const name = parts[0] || null;
      const avatar = parts[1] || null;
      if (!name && !avatar) {
        return message.reply('Kullanım: `.log-gorunum ayarla <isim> | <avatarURL>` (avatar opsiyonel, ayırıcı: `|`)');
      }
      if (avatar && !/^https?:\/\//i.test(avatar)) {
        return message.reply('Avatar URL geçerli bir http(s) bağlantısı olmalı.');
      }
      await prisma.guild.update({
        where: { guildId },
        data: {
          logDisplayName: name ? name.slice(0, 80) : null,
          logDisplayAvatar: avatar || null,
          logWebhookId: null, // yeni ayarla yeniden oluşturulsun
          logWebhookToken: null
        }
      });
      clearGuildSettingsCache(guildId);
      return message.reply(`✅ Özel log görünümü ayarlandı.${name ? `\nİsim: **${name}**` : ''}${avatar ? `\nAvatar: ${avatar}` : ''}\nNot: Webhook oluşturmak için botun log kanalında "Webhookları Yönet" izni olmalı.`);
    }

    const settings = await getGuildSettings(guildId);
    const embed = new EmbedBuilder()
      .setTitle('🎭 Log Görünümü')
      .addFields(
        { name: 'Özel İsim', value: settings?.logDisplayName || 'Varsayılan (bot)', inline: true },
        { name: 'Özel Avatar', value: settings?.logDisplayAvatar ? settings.logDisplayAvatar : 'Varsayılan (bot)', inline: true },
        { name: 'Log Kanalı', value: settings?.logChannel ? `<#${settings.logChannel}>` : 'Ayarlı değil', inline: true },
        { name: 'Rol Log Kanalı', value: settings?.roleLogChannel ? `<#${settings.roleLogChannel}>` : 'Genel log kanalı', inline: true }
      )
      .setColor(0x5865F2);
    if (settings?.logDisplayAvatar) embed.setThumbnail(settings.logDisplayAvatar);
    await message.reply({ embeds: [embed] });
  }
};

export const rolLog = {
  name: 'rol-log',
  description: 'Rol değişikliklerinin gönderileceği log kanalını ayarlar',
  usage: '.rol-log <#kanal|off|durum>',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const raw = (args[0] || 'durum').toLocaleLowerCase('tr');
    const guildId = message.guildId!;

    if (raw === 'durum') {
      const settings = await getGuildSettings(guildId);
      return message.reply(`Rol log kanalı: ${settings?.roleLogChannel ? `<#${settings.roleLogChannel}>` : 'Genel log kanalı kullanılıyor (' + (settings?.logChannel ? `<#${settings.logChannel}>` : 'ayarlı değil') + ')'}`);
    }

    const channel = message.mentions.channels.first() as TextChannel | undefined;
    let channelId: string | null = null;
    if (channel) channelId = channel.id;
    else if (raw === 'off' || raw === 'kapat') channelId = null;
    else if (/^\d{15,20}$/.test(args[0])) channelId = args[0];
    else return message.reply('Kullanım: `.rol-log <#kanal|off|durum>`');

    await prisma.guild.update({ where: { guildId }, data: { roleLogChannel: channelId } });
    clearGuildSettingsCache(guildId);
    await message.reply(channelId ? `✅ Rol log kanalı <#${channelId}> olarak ayarlandı.` : '✅ Ayrı rol log kanalı kaldırıldı (genel log kanalı kullanılacak).');
  }
};
