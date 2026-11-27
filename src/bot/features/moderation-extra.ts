/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';

async function logCase(message: Message, userId: string, userName: string, action: string, reason?: string, duration?: string) {
  await prisma.case.create({
    data: {
      guildId: message.guildId!, userId, userName,
      moderatorId: message.author.id, moderator: message.author.tag,
      action, reason: reason || null, duration: duration || null,
      createdAt: new Date().toISOString()
    }
  }).catch(() => {});
}

export const unban = {
  name: 'unban',
  description: 'Yasaklı kullanıcının yasağını kaldırır',
  usage: '.unban <user ID> [sebep]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['BanMembers'],
  execute: async (message: Message, args: string[]) => {
    const id = args[0];
    if (!/^\d{15,20}$/.test(id || '')) return message.reply('Geçerli bir kullanıcı ID belirtmelisin.');
    try {
      const user = await message.client.users.fetch(id);
      await message.guild?.members.unban(user, args.slice(1).join(' ') || 'Unban');
      await logCase(message, id, user.tag, 'UNBAN', args.slice(1).join(' '));
      await message.reply(`✅ **${user.tag}** yasağı kaldırıldı.`);
    } catch {
      await message.reply('Bu kullanıcı yasaklı değil veya işlem başarısız.');
    }
  }
};

export const forceban = {
  name: 'forceban',
  description: 'ID ile kullanıcıyı yasaklar (sunucuda olmasa bile)',
  usage: '.forceban <user ID> [sebep]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['BanMembers'],
  execute: async (message: Message, args: string[]) => {
    const id = args[0];
    if (!/^\d{15,20}$/.test(id || '')) return message.reply('Geçerli bir kullanıcı ID belirtmelisin.');
    const reason = args.slice(1).join(' ') || 'Forceban';
    try {
      await message.guild?.members.ban(id, { reason });
      await logCase(message, id, id, 'FORCEBAN', reason);
      await message.reply(`✅ **${id}** yasaklandı.`);
    } catch (e) {
      await message.reply('Yasaklama başarısız.');
    }
  }
};

function parseMs(value: string): number | null {
  const m = value.match(/^(\d+)(s|sn|m|dk|h|sa|g)$/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  const map: Record<string, number> = { s: 1000, sn: 1000, m: 60000, dk: 60000, h: 3600000, sa: 3600000, g: 86400000 };
  return n * (map[m[2].toLowerCase()] || 0);
}

export const timeout = {
  name: 'timeout',
  description: 'Kullanıcıyı geçici olarak susturur',
  usage: '.timeout @kullanıcı <süre: 10m/1sa/1g> [sebep]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ModerateMembers'],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const ms = parseMs(args[1] || '');
    if (!target || !ms) return message.reply('Kullanım: `.timeout @kullanıcı <10m|1sa|1g> [sebep]`');
    const reason = args.slice(2).join(' ') || 'Timeout';
    await target.timeout(ms, reason).catch(() => message.reply('Timeout uygulanamadı (yetki sırası olabilir).'));
    await logCase(message, target.id, target.user.tag, 'TIMEOUT', reason, `${ms / 1000}sn`);
    await message.reply(`⏳ **${target.user.tag}** ${args[1]} süreyle susturuldu.`);
  }
};

export const untimeout = {
  name: 'untimeout',
  description: 'Timeout cezasını kaldırır',
  usage: '.untimeout @kullanıcı',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ModerateMembers'],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    if (!target) return message.reply('Bir kullanıcı etiketlemelisin.');
    await target.timeout(null).catch(() => message.reply('Timeout kaldırılamadı.'));
    await logCase(message, target.id, target.user.tag, 'UNTIMEOUT');
    await message.reply(`✅ **${target.user.tag}** timeout cezası kaldırıldı.`);
  }
};

export const banList = {
  name: 'ban-list',
  description: 'Sunucunun yasaklı kullanıcılarını listeler',
  usage: '.ban-list',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['BanMembers'],
  execute: async (message: Message, args: string[]) => {
    const bans = await message.guild?.bans.fetch().catch(() => null);
    if (!bans || bans.size === 0) return message.reply('Yasaklı kullanıcı yok.');
    const lines = [...bans.values()].slice(0, 20).map(b => `• **${b.user.tag}** — ${b.reason || 'sebep yok'}`);
    const embed = new EmbedBuilder()
      .setTitle(`🔨 Yasaklı Kullanıcılar (${bans.size})`)
      .setDescription(lines.join('\n'))
      .setColor(0xE74C3C);
    await message.reply({ embeds: [embed] });
  }
};

export const kilitle = {
  name: 'kilitle',
  description: 'Kanalı mesaj göndermeye kapatır / açar',
  usage: '.kilitle [aç]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ManageChannels'],
  execute: async (message: Message, args: string[]) => {
    const open = ['aç', 'ac', 'open'].includes((args[0] || '').toLocaleLowerCase('tr'));
    const channel = message.channel;
    await (channel as any).permissionOverwrites.edit(message.guildId!, { SendMessages: open ? null : false }).catch(() => {
      message.reply('Kanal izinleri düzenlenemedi.');
      return;
    });
    await message.reply(open ? '🔓 Kanal açıldı.' : '🔒 Kanal kilitlendi.');
  }
};

export const kanalAciklama = {
  name: 'kanal-açıklama',
  description: 'Kanal açıklamasını değiştirir',
  usage: '.kanal-açıklama <açıklama>',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ManageChannels'],
  execute: async (message: Message, args: string[]) => {
    const topic = args.join(' ');
    if (!topic) return message.reply('Bir açıklama belirtmelisin.');
    await (message.channel as any).setTopic(topic.slice(0, 1024)).catch(() => message.reply('Açıklama ayarlanamadı.'));
    await message.reply(`✅ Kanal açıklaması güncellendi: ${topic}`);
  }
};
