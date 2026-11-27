/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../database/prisma';
import { logCommand } from '../utils/helpers';

async function getConfig(guildId: string) {
  let cfg = await (prisma as any).levelConfig.findUnique({ where: { guildId } }).catch(() => null);
  if (!cfg) cfg = await (prisma as any).levelConfig.create({ data: { guildId, enabled: true, announce: true, updatedAt: new Date().toISOString() } }).catch(() => null);
  return cfg;
}

export const levelSistemi = {
  name: 'level-sistemi',
  description: 'Seviye sistemini açar/kapatır veya log kanalını ayarlar',
  usage: '.level-sistemi <aç|kapat|durum|log #kanal|log kapat|duyuru aç|duyuru kapat>',
  category: 'levels',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const sub = (args[0] || 'durum').toLocaleLowerCase('tr');
    const cfg = await getConfig(guildId);

    if (sub === 'durum') {
      return message.reply(
        `📈 **Seviye Sistemi**\n` +
        `Durum: ${cfg?.enabled !== false ? 'Açık' : 'Kapalı'}\n` +
        `Duyuru: ${cfg?.announce !== false ? 'Açık' : 'Kapalı'}\n` +
        `Log Kanalı: ${cfg?.logChannelId ? `<#${cfg.logChannelId}>` : 'Varsayılan (mesaj kanalı)'}`
      );
    }

    if (sub === 'aç' || sub === 'ac' || sub === 'acik') {
      await (prisma as any).levelConfig.upsert({ where: { guildId }, update: { enabled: true, updatedAt: new Date().toISOString() }, create: { guildId, enabled: true, announce: true, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Seviye sistemi açıldı.');
    }
    if (sub === 'kapat' || sub === 'kapa') {
      await (prisma as any).levelConfig.upsert({ where: { guildId }, update: { enabled: false, updatedAt: new Date().toISOString() }, create: { guildId, enabled: false, announce: true, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Seviye sistemi kapatıldı.');
    }
    if (sub === 'duyuru') {
      const val = (args[1] || '').toLocaleLowerCase('tr');
      const announce = !(val === 'kapat' || val === 'kapalı' || val === 'off');
      await (prisma as any).levelConfig.upsert({ where: { guildId }, update: { announce, updatedAt: new Date().toISOString() }, create: { guildId, enabled: true, announce, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Seviye atlama duyuruları **${announce ? 'açıldı' : 'kapatıldı'}**.`);
    }
    if (sub === 'log' || sub === 'log-kanal' || sub === 'kanal') {
      const channel = message.mentions.channels.first() || (args[1] && /^\d{15,20}$/.test(args[1]) ? message.guild?.channels.cache.get(args[1]) : null);
      const off = ['kapat', 'off', 'sıfırla', 'sifirla'].includes((args[1] || '').toLocaleLowerCase('tr'));
      if (!channel && !off) return message.reply('Kullanım: `.level-sistemi log <#kanal|kapat>`');
      const logChannelId = off ? null : channel!.id;
      await (prisma as any).levelConfig.upsert({ where: { guildId }, update: { logChannelId, updatedAt: new Date().toISOString() }, create: { guildId, enabled: true, announce: true, logChannelId, updatedAt: new Date().toISOString() } });
      return message.reply(logChannelId ? `✅ Seviye log/duyuru kanalı <#${logChannelId}> olarak ayarlandı.` : '✅ Seviye log kanalı sıfırlandı (duyurular mesaj kanalında gösterilecek).');
    }

    return message.reply('Kullanım: `.level-sistemi <aç|kapat|durum|log #kanal|log kapat|duyuru aç|duyuru kapat>`');
  }
};

function levelFromXp(xp: number) {
  return Math.floor(Math.max(0, xp) / 100) + 1;
}

export const xpSil = {
  name: 'xp-sil',
  description: 'Kullanıcıdan XP siler',
  usage: '.xp-sil @kullanıcı <xp>',
  category: 'levels',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const amount = parseInt(args[1]);
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');
    if (isNaN(amount) || amount <= 0) return message.reply('Geçerli bir XP miktarı belirtmelisin.');

    try {
      const existing = await prisma.userLevel.findUnique({ where: { guildId_userId: { guildId: message.guildId!, userId: target.id } } });
      if (!existing) return message.reply('Bu kullanıcının seviye verisi bulunmuyor.');
      const newXp = Math.max(0, existing.xp - amount);
      const newLevel = levelFromXp(newXp);
      await prisma.userLevel.update({ where: { id: existing.id }, data: { xp: newXp, level: newLevel, userName: target.user.tag } });
      await logCommand(message, 'xp-sil', [target.user.tag, String(amount)], true);
      await message.reply(`✅ ${target.user.tag} kullanıcısından ${amount} XP silindi. Yeni XP: **${newXp}**, Seviye: **${newLevel}**`);
    } catch (e: any) {
      await logCommand(message, 'xp-sil', [target.user.tag, String(amount)], false, e?.message);
      await message.reply('XP silinirken hata oluştu.');
    }
  }
};

export const levelSil = {
  name: 'level-sil',
  description: 'Kullanıcının seviyesini düşürür',
  usage: '.level-sil @kullanıcı <seviye>',
  category: 'levels',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const amount = parseInt(args[1]);
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');
    if (isNaN(amount) || amount <= 0) return message.reply('Geçerli bir seviye miktarı belirtmelisin.');

    try {
      const existing = await prisma.userLevel.findUnique({ where: { guildId_userId: { guildId: message.guildId!, userId: target.id } } });
      if (!existing) return message.reply('Bu kullanıcının seviye verisi bulunmuyor.');
      const newLevel = Math.max(1, existing.level - amount);
      const newXp = Math.max(0, (newLevel - 1) * 100 + (existing.xp % 100));
      await prisma.userLevel.update({ where: { id: existing.id }, data: { xp: newXp, level: newLevel, userName: target.user.tag } });
      await logCommand(message, 'level-sil', [target.user.tag, String(amount)], true);
      await message.reply(`✅ ${target.user.tag} kullanıcısının seviyesi ${amount} düşürüldü. Yeni seviye: **${newLevel}**`);
    } catch (e: any) {
      await logCommand(message, 'level-sil', [target.user.tag, String(amount)], false, e?.message);
      await message.reply('Seviye düşürülürken hata oluştu.');
    }
  }
};

export const levelEkle = {
  name: 'level-ekle-seviye',
  description: 'Kullanıcıya seviye ekler',
  usage: '.level-ekle-seviye @kullanıcı <seviye>',
  category: 'levels',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const amount = parseInt(args[1]);
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');
    if (isNaN(amount) || amount <= 0) return message.reply('Geçerli bir seviye miktarı belirtmelisin.');

    try {
      const existing = await prisma.userLevel.findUnique({ where: { guildId_userId: { guildId: message.guildId!, userId: target.id } } });
      const baseXp = existing ? existing.xp : 0;
      const baseLevel = existing ? existing.level : 1;
      const newLevel = baseLevel + amount;
      const newXp = Math.max(baseXp, (newLevel - 1) * 100);
      const updated = await prisma.userLevel.upsert({
        where: { guildId_userId: { guildId: message.guildId!, userId: target.id } },
        update: { xp: newXp, level: newLevel, userName: target.user.tag },
        create: { guildId: message.guildId!, userId: target.id, userName: target.user.tag, xp: newXp, level: newLevel, messages: 0 }
      });
      await logCommand(message, 'level-ekle-seviye', [target.user.tag, String(amount)], true);
      await message.reply(`✅ ${target.user.tag} kullanıcısına ${amount} seviye eklendi. Yeni seviye: **${updated.level}**`);
    } catch (e: any) {
      await logCommand(message, 'level-ekle-seviye', [target.user.tag, String(amount)], false, e?.message);
      await message.reply('Seviye eklenirken hata oluştu.');
    }
  }
};
