/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';

async function getConfig(guildId: string) {
  let cfg = await (prisma as any).warnConfig.findUnique({ where: { guildId } }).catch(() => null);
  if (!cfg) cfg = await (prisma as any).warnConfig.create({ data: { guildId, enabled: true, limit: 3, action: 'mute', muteMinutes: 60, updatedAt: new Date().toISOString() } }).catch(() => null);
  return cfg;
}

export const warnAyar = {
  name: 'warn-ayar',
  description: 'Uyarı sistemi ayarlarını yapılandırır',
  usage: '.warn-ayar <durum|aç|kapat|limit|eylem|süre|log> ...',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const sub = (args[0] || 'durum').toLocaleLowerCase('tr');
    const cfg = await getConfig(guildId);

    if (sub === 'durum') {
      const embed = new EmbedBuilder()
        .setTitle('⚠️ Uyarı Sistemi Ayarları')
        .addFields(
          { name: 'Durum', value: cfg?.enabled !== false ? 'Açık' : 'Kapalı', inline: true },
          { name: 'Uyarı Limiti', value: String(cfg?.limit ?? 3), inline: true },
          { name: 'Eylem', value: String(cfg?.action || 'mute'), inline: true },
          { name: 'Susturma Süresi (dk)', value: String(cfg?.muteMinutes ?? 60), inline: true },
          { name: 'Log Kanalı', value: cfg?.logChannelId ? `<#${cfg.logChannelId}>` : 'Genel log kanalı', inline: true }
        )
        .setColor(0xF39C12);
      return message.reply({ embeds: [embed] });
    }

    if (sub === 'aç' || sub === 'ac') {
      await (prisma as any).warnConfig.upsert({ where: { guildId }, update: { enabled: true, updatedAt: new Date().toISOString() }, create: { guildId, enabled: true, limit: cfg?.limit ?? 3, action: cfg?.action ?? 'mute', muteMinutes: cfg?.muteMinutes ?? 60, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Uyarı sistemi açıldı.');
    }
    if (sub === 'kapat') {
      await (prisma as any).warnConfig.upsert({ where: { guildId }, update: { enabled: false, updatedAt: new Date().toISOString() }, create: { guildId, enabled: false, limit: cfg?.limit ?? 3, action: cfg?.action ?? 'mute', muteMinutes: cfg?.muteMinutes ?? 60, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Uyarı sistemi otomatik eylemleri kapatıldı.');
    }
    if (sub === 'limit') {
      const n = parseInt(args[1]);
      if (isNaN(n) || n < 1 || n > 50) return message.reply('Geçerli bir limit belirtmelisin (1-50).');
      await (prisma as any).warnConfig.upsert({ where: { guildId }, update: { limit: n, updatedAt: new Date().toISOString() }, create: { guildId, enabled: true, limit: n, action: cfg?.action ?? 'mute', muteMinutes: cfg?.muteMinutes ?? 60, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Uyarı limiti **${n}** olarak ayarlandı.`);
    }
    if (sub === 'eylem' || sub === 'action') {
      const action = (args[1] || '').toLocaleLowerCase('tr');
      if (!['mute', 'kick', 'ban', 'none', 'yok'].includes(action)) return message.reply('Eylem: `mute`, `kick`, `ban` veya `none` olabilir.');
      const normalized = action === 'yok' ? 'none' : action;
      await (prisma as any).warnConfig.upsert({ where: { guildId }, update: { action: normalized, updatedAt: new Date().toISOString() }, create: { guildId, enabled: true, limit: cfg?.limit ?? 3, action: normalized, muteMinutes: cfg?.muteMinutes ?? 60, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Uyarı limiti dolduğunda uygulanacak eylem **${normalized}** olarak ayarlandı.`);
    }
    if (sub === 'süre' || sub === 'sure') {
      const n = parseInt(args[1]);
      if (isNaN(n) || n < 1 || n > 40320) return message.reply('Geçerli bir süre (dakika) belirtmelisin (1-40320).');
      await (prisma as any).warnConfig.upsert({ where: { guildId }, update: { muteMinutes: n, updatedAt: new Date().toISOString() }, create: { guildId, enabled: true, limit: cfg?.limit ?? 3, action: cfg?.action ?? 'mute', muteMinutes: n, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Uyarı cezası susturma süresi **${n} dakika** olarak ayarlandı.`);
    }
    if (sub === 'log' || sub === 'log-kanal') {
      const off = ['kapat', 'off', 'sıfırla', 'sifirla'].includes((args[1] || '').toLocaleLowerCase('tr'));
      const channel = message.mentions.channels.first() || (args[1] && /^\d{15,20}$/.test(args[1]) ? message.guild?.channels.cache.get(args[1]) : null);
      if (!channel && !off) return message.reply('Kullanım: `.warn-ayar log <#kanal|kapat>`');
      const logChannelId = off ? null : channel!.id;
      await (prisma as any).warnConfig.upsert({ where: { guildId }, update: { logChannelId, updatedAt: new Date().toISOString() }, create: { guildId, enabled: true, limit: cfg?.limit ?? 3, action: cfg?.action ?? 'mute', muteMinutes: cfg?.muteMinutes ?? 60, logChannelId, updatedAt: new Date().toISOString() } });
      return message.reply(logChannelId ? `✅ Uyarı log kanalı <#${logChannelId}> olarak ayarlandı.` : '✅ Uyarı log kanalı sıfırlandı.');
    }

    return message.reply('Kullanım: `.warn-ayar <durum|aç|kapat|limit <sayı>|eylem <mute|kick|ban|none>|süre <dakika>|log <#kanal|kapat>>`');
  }
};