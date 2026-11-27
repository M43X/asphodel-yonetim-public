/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, GuildMember } from 'discord.js';
import { prisma } from '../../database/prisma';

async function getConfig(guildId: string) {
  let config = await prisma.welcomeConfig.findUnique({ where: { guildId } });
  if (!config) config = await prisma.welcomeConfig.create({ data: { guildId } });
  return config as any;
}

function applyTemplate(template: string, member: GuildMember): string {
  return template
    .replace(/\{user\}/g, `<@${member.id}>`)
    .replace(/\{username\}/g, member.user.username)
    .replace(/\{tag\}/g, member.user.tag)
    .replace(/\{guild\}/g, member.guild.name)
    .replace(/\{count\}/g, String(member.guild.memberCount));
}

function isOff(v?: string) {
  const s = (v || '').toLocaleLowerCase('tr');
  return ['off', 'kapat', 'kapa', 'sıfırla', 'sifirla', 'yok', 'pasif'].includes(s);
}

export const karsilamaAyar = {
  name: 'karşılama-ayar',
  description: 'Karşılama/ayrılma kanalını ayarlar',
  usage: '.karşılama-ayar <#kanal|kapat>',
  category: 'welcome',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const channel = message.mentions.channels.first();
    const raw = args[0];
    let channelId: string | null = null;
    if (channel) channelId = channel.id;
    else if (raw && !isOff(raw) && /^\d{15,20}$/.test(raw)) channelId = raw;
    else if (!isOff(raw)) return message.reply('Kullanım: `.karşılama-ayar <#kanal|kapat>`');

    await prisma.welcomeConfig.upsert({
      where: { guildId: message.guildId! },
      update: { channelId, enabled: !!channelId },
      create: { guildId: message.guildId!, channelId, enabled: !!channelId }
    });
    await message.reply(channelId ? `✅ Karşılama kanalı <#${channelId}> ayarlandı.` : '✅ Karşılama sistemi kapatıldı.');
  }
};

export const karsilamaMesaj = {
  name: 'karşılama-mesaj',
  description: 'Karşılama mesajını ayarlar ({user}, {username}, {guild}, {count})',
  usage: '.karşılama-mesaj <mesaj>',
  category: 'welcome',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const text = args.join(' ').trim();
    if (!text) return message.reply('Bir mesaj belirtmelisin.');
    await prisma.welcomeConfig.upsert({
      where: { guildId: message.guildId! },
      update: { welcomeMessage: text.slice(0, 500), enabled: true },
      create: { guildId: message.guildId!, welcomeMessage: text.slice(0, 500), enabled: true }
    });
    await message.reply('✅ Karşılama mesajı güncellendi.');
  }
};

export const ayrilmaMesaj = {
  name: 'ayrılma-mesaj',
  description: 'Ayrılma mesajını ayarlar',
  usage: '.ayrılma-mesaj <mesaj>',
  category: 'welcome',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const text = args.join(' ').trim();
    if (!text) return message.reply('Bir mesaj belirtmelisin.');
    await prisma.welcomeConfig.upsert({
      where: { guildId: message.guildId! },
      update: { leaveMessage: text.slice(0, 500), enabled: true },
      create: { guildId: message.guildId!, leaveMessage: text.slice(0, 500), enabled: true }
    });
    await message.reply('✅ Ayrılma mesajı güncellendi.');
  }
};

export const otoTag = {
  name: 'oto-tag',
  description: 'Yeni gelenlere otomatik isim tagı verir',
  usage: '.oto-tag <tag|kapat>',
  category: 'welcome',
  roleCategory: 'YONETIM',
  permissions: ['ManageNicknames'],
  execute: async (message: Message, args: string[]) => {
    const tag = args.join(' ').trim();
    const value = !tag || isOff(tag) ? null : tag.slice(0, 20);
    await prisma.welcomeConfig.upsert({
      where: { guildId: message.guildId! },
      update: { autoTag: value },
      create: { guildId: message.guildId!, autoTag: value }
    });
    await message.reply(value ? `✅ Oto-tag **${value}** olarak ayarlandı.` : '✅ Oto-tag kapatıldı.');
  }
};

export const otoRolExtra = {
  name: 'oto-rol',
  description: 'Yeni gelenlere otomatik rol verir',
  usage: '.oto-rol <@rol|kapat>',
  category: 'welcome',
  roleCategory: 'YONETIM',
  permissions: ['ManageRoles'],
  execute: async (message: Message, args: string[]) => {
    const role = message.mentions.roles.first();
    const raw = args[0];
    const roleId = role?.id || (!raw || isOff(raw) ? null : (/^\d{15,20}$/.test(raw) ? raw : null));
    if (!roleId && raw && !isOff(raw)) return message.reply('Bir rol etiketlemelisin veya kapatmak için `kapat` yazmalısın.');
    await prisma.welcomeConfig.upsert({
      where: { guildId: message.guildId! },
      update: { autoRoleId: roleId },
      create: { guildId: message.guildId!, autoRoleId: roleId }
    });
    await message.reply(roleId ? `✅ Oto-rol <@&${roleId}> olarak ayarlandı.` : '✅ Oto-rol kapatıldı.');
  }
};

export const karsilamaDurum = {
  name: 'karşılama-durum',
  description: 'Karşılama ve oto ayarları gösterir',
  usage: '.karşılama-durum',
  category: 'welcome',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const c = await getConfig(message.guildId!);
    await message.reply(
      `🎉 **Karşılama Ayarları**\n` +
      `Durum: ${c.enabled ? 'Açık' : 'Kapalı'}\n` +
      `Karşılama Kanalı: ${c.channelId ? `<#${c.channelId}>` : 'Yok'}\n` +
      `Ayrılma Kanalı: ${c.leaveChannelId ? `<#${c.leaveChannelId}>` : (c.channelId ? `<#${c.channelId}> (aynı)` : 'Yok')}\n` +
      `Etiket Kanalı: ${c.tagChannelId ? `<#${c.tagChannelId}>` : 'Yok'}\n` +
      `Oto-tag: \`${c.autoTag || 'Yok'}\`\n` +
      `Oto-rol: ${c.autoRoleId ? `<@&${c.autoRoleId}>` : 'Yok'}\n` +
      `Karşılama: \`${c.welcomeMessage}\`\n` +
      `Ayrılma: \`${c.leaveMessage}\``
    );
  }
};

export const etiketKanal = {
  name: 'etiket-kanal',
  description: 'Yeni gelen üyelerin etiketleneceği kanalı ayarlar (etiket mesajı otomatik silinir)',
  usage: '.etiket-kanal <#kanal|off>',
  category: 'welcome',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const raw = (args[0] || '').toLocaleLowerCase('tr');
    const channel = message.mentions.channels.first();
    let channelId: string | null = null;
    if (channel) channelId = channel.id;
    else if (raw === 'off' || raw === 'kapat') channelId = null;
    else if (args[0] && /^\d{15,20}$/.test(args[0])) channelId = args[0];
    else return message.reply('Kullanım: `.etiket-kanal <#kanal|off>`');

    await prisma.welcomeConfig.upsert({
      where: { guildId: message.guildId! },
      update: { tagChannelId: channelId },
      create: { guildId: message.guildId!, tagChannelId: channelId }
    });
    await message.reply(channelId ? `✅ Etiket kanalı <#${channelId}> olarak ayarlandı.` : '✅ Etiket kanalı kapatıldı.');
  }
};

export const ayrilmaKanal = {
  name: 'ayrılma-kanal',
  description: 'Ayrılma mesajlarının gönderileceği kanalı ayarlar',
  usage: '.ayrılma-kanal <#kanal|off>',
  category: 'welcome',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const raw = (args[0] || '').toLocaleLowerCase('tr');
    const channel = message.mentions.channels.first();
    let channelId: string | null = null;
    if (channel) channelId = channel.id;
    else if (raw === 'off' || raw === 'kapat') channelId = null;
    else if (args[0] && /^\d{15,20}$/.test(args[0])) channelId = args[0];
    else return message.reply('Kullanım: `.ayrılma-kanal <#kanal|off>` (boş bırakılırsa karşılama kanalı kullanılır)');

    await prisma.welcomeConfig.upsert({
      where: { guildId: message.guildId! },
      update: { leaveChannelId: channelId },
      create: { guildId: message.guildId!, leaveChannelId: channelId }
    });
    await message.reply(channelId ? `✅ Ayrılma kanalı <#${channelId}> olarak ayarlandı.` : '✅ Ayrılma kanalı sıfırlandı (karşılama kanalı kullanılacak).');
  }
};

export function setupWelcomeEvents(client: Client) {
  client.on('guildMemberAdd', async (member: GuildMember) => {
    try {
      // Kayıt sistemi aktifse karşılama/oto-rol/oto-tag akışını kayıt sistemi yönetir.
      const reg = await (prisma as any).registerConfig.findUnique({ where: { guildId: member.guild.id } }).catch(() => null);
      const registerActive = !!(reg?.enabled && reg?.channelId);

      const config = await getConfig(member.guild.id);

      if (!registerActive) {
        if (config.autoRoleId) {
          const role = member.guild.roles.cache.get(config.autoRoleId);
          if (role) await member.roles.add(role).catch(() => {});
        }
        if (config.autoTag && !member.user.bot) {
          const current = member.displayName;
          const tag = config.autoTag.startsWith('[') ? config.autoTag : ` [${config.autoTag}]`;
          if (!current.includes(config.autoTag)) await member.setNickname(`${current}${tag}`.slice(0, 32)).catch(() => {});
        }
      }

      // Etiket kanalı (varsa) kayıt sistemiyle birlikte de çalışabilir
      if (config.tagChannelId) {
        const tagChannel = member.guild.channels.cache.get(config.tagChannelId);
        if (tagChannel?.isTextBased()) {
          const sent = await (tagChannel as any).send(`${member}`).catch(() => null);
          if (sent) setTimeout(() => sent.delete().catch(() => {}), 1000);
        }
      }

      // Normal karşılama mesajı: kayıt sistemi aktifse gönderme (kayıt paneli gönderilir)
      if (!registerActive && config.enabled && config.channelId) {
        const channel = member.guild.channels.cache.get(config.channelId);
        if (channel?.isTextBased()) await (channel as any).send(applyTemplate(config.welcomeMessage, member)).catch(() => {});
      }
    } catch (e) {
      console.error('Karşılama olay hatası:', e);
    }
  });

  client.on('guildMemberRemove', async (member: GuildMember) => {
    try {
      const config = await getConfig(member.guild.id);
      if (!config.enabled) return;
      const leaveId = config.leaveChannelId || config.channelId;
      if (!leaveId) return;
      const channel = member.guild.channels.cache.get(leaveId);
      if (channel?.isTextBased()) {
        await (channel as any).send(
          config.leaveMessage
            .replace(/\{user\}/g, `<@${member.id}>`)
            .replace(/\{username\}/g, member.user.username)
            .replace(/\{tag\}/g, member.user.tag)
            .replace(/\{guild\}/g, member.guild.name)
            .replace(/\{count\}/g, String(member.guild.memberCount))
        ).catch(() => {});
      }
    } catch (e) {
      console.error('Ayrılma olay hatası:', e);
    }
  });
}
