/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder, MessageReaction, User, PartialMessageReaction, PartialUser, TextChannel } from 'discord.js';
import { prisma } from '../../database/prisma';

async function getConfig(guildId: string) {
  let cfg = await (prisma as any).starboardConfig.findUnique({ where: { guildId } });
  if (!cfg) cfg = await (prisma as any).starboardConfig.create({ data: { guildId, updatedAt: new Date().toISOString() } });
  return cfg;
}

async function fetchPartials(reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser) {
  if (reaction.partial) await reaction.fetch().catch(() => {});
  if (user.partial) await user.fetch().catch(() => {});
  if (reaction.message?.partial) await reaction.message.fetch().catch(() => {});
}

function starEmojiMatch(reaction: any, cfgEmoji: string) {
  const e = reaction.emoji;
  if (!e) return false;
  if (cfgEmoji === '⭐' || cfgEmoji === 'star') return e.name === '⭐';
  if (/^[0-9]+$/.test(cfgEmoji)) return e.id === cfgEmoji;
  return e.name === cfgEmoji || e.toString() === cfgEmoji;
}

async function buildEmbed(msg: any, count: number, emoji: string) {
  const embed = new EmbedBuilder()
    .setAuthor({ name: msg.author?.tag || 'Bilinmiyor', iconURL: msg.author?.displayAvatarURL?.() })
    .setDescription((msg.content || '_İçerik yok_').slice(0, 2000))
    .addFields({ name: 'Kaynak', value: `[Mesaja git](${msg.url})`, inline: true })
    .setColor(0xF1C40F)
    .setFooter({ text: `${emoji} ${count}` })
    .setTimestamp(msg.createdAt || new Date());
  const att = msg.attachments?.first?.();
  if (att && /(\.png|\.jpg|\.jpeg|\.gif|\.webp)$/i.test(att.url || att.name || '')) {
    embed.setImage(att.url);
  }
  return embed;
}

async function syncStarboard(client: Client, reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser) {
  await fetchPartials(reaction, user);
  const msg = reaction.message as any;
  if (!msg?.guildId) return;
  const cfg = await getConfig(msg.guildId);
  if (!cfg?.enabled || !cfg.channelId) return;
  if (!starEmojiMatch(reaction, cfg.emoji || '⭐')) return;

  const users = await reaction.users.fetch().catch(() => null);
  let count = users ? users.size : (reaction.count || 0);
  if (!cfg.selfStar && msg.author?.id) {
    if (users?.has(msg.author.id)) count = Math.max(0, count - 1);
  }

  const existing = await (prisma as any).starboardEntry.findUnique({
    where: { guildId_sourceMessageId: { guildId: msg.guildId, sourceMessageId: msg.id } }
  }).catch(() => null);

  const guild = msg.guild || await client.guilds.fetch(msg.guildId).catch(() => null);
  if (!guild) return;
  const sbChannel = guild.channels.cache.get(cfg.channelId) || await guild.channels.fetch(cfg.channelId).catch(() => null);
  if (!sbChannel || !(sbChannel as TextChannel).isTextBased()) return;

  if (count < (cfg.threshold || 3)) {
    // eşik altına düştüyse starboard mesajını silme yerine sayacı güncelleme/silme politikası: kaldır
    if (existing?.starboardMessageId) {
      const sbMsg = await (sbChannel as TextChannel).messages.fetch(existing.starboardMessageId).catch(() => null);
      if (sbMsg) await sbMsg.delete().catch(() => {});
      await (prisma as any).starboardEntry.delete({ where: { id: existing.id } }).catch(() => {});
    }
    return;
  }

  const embed = await buildEmbed(msg, count, cfg.emoji || '⭐');

  if (existing?.starboardMessageId) {
    const sbMsg = await (sbChannel as TextChannel).messages.fetch(existing.starboardMessageId).catch(() => null);
    if (sbMsg) {
      await sbMsg.edit({ embeds: [embed] }).catch(() => {});
      await (prisma as any).starboardEntry.update({ where: { id: existing.id }, data: { starCount: count, updatedAt: new Date().toISOString() } }).catch(() => {});
      return;
    }
  }

  const sent = await (sbChannel as TextChannel).send({ embeds: [embed] }).catch(() => null);
  if (!sent) return;
  await (prisma as any).starboardEntry.upsert({
    where: { guildId_sourceMessageId: { guildId: msg.guildId, sourceMessageId: msg.id } },
    update: { starboardMessageId: sent.id, starCount: count, updatedAt: new Date().toISOString(), sourceChannelId: msg.channelId },
    create: { guildId: msg.guildId, sourceChannelId: msg.channelId, sourceMessageId: msg.id, starboardMessageId: sent.id, starCount: count, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
  });
}

export function setupStarboard(client: Client) {
  client.on('messageReactionAdd', async (reaction, user) => { await syncStarboard(client, reaction as any, user as any).catch(() => {}); });
  client.on('messageReactionRemove', async (reaction, user) => { await syncStarboard(client, reaction as any, user as any).catch(() => {}); });
}

export const starboardAyar = {
  name: 'starboard',
  description: 'Yıldız panosu (starboard) ayarları',
  usage: '.starboard <aç|kapat|kanal|eşik|emoji|durum>',
  category: 'community',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    if (!message.guildId) return;
    const sub = (args[0] || '').toLocaleLowerCase('tr');
    const cfg = await getConfig(message.guildId);

    if (sub === 'aç' || sub === 'ac' || sub === 'on') {
      await (prisma as any).starboardConfig.update({ where: { guildId: message.guildId }, data: { enabled: true, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Starboard sistemi açıldı.');
    }
    if (sub === 'kapat' || sub === 'off') {
      await (prisma as any).starboardConfig.update({ where: { guildId: message.guildId }, data: { enabled: false, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Starboard sistemi kapatıldı.');
    }
    if (sub === 'kanal' || sub === 'channel') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.reply('Kullanım: `.starboard kanal <#kanal>`');
      await (prisma as any).starboardConfig.update({ where: { guildId: message.guildId }, data: { channelId: ch.id, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Starboard kanalı ${ch} olarak ayarlandı.`);
    }
    if (sub === 'eşik' || sub === 'esik' || sub === 'threshold') {
      const n = parseInt(args[1], 10);
      if (!n || n < 1 || n > 50) return message.reply('Eşik 1-50 arasında bir sayı olmalı.');
      await (prisma as any).starboardConfig.update({ where: { guildId: message.guildId }, data: { threshold: n, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Starboard eşiği **${n}** olarak ayarlandı.`);
    }
    if (sub === 'emoji') {
      const e = args[1];
      if (!e) return message.reply('Kullanım: `.starboard emoji <emoji>` (varsayılan: ⭐)');
      await (prisma as any).starboardConfig.update({ where: { guildId: message.guildId }, data: { emoji: e, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Starboard emojisi ${e} olarak ayarlandı.`);
    }
    if (sub === 'durum' || !sub) {
      return message.reply(
        `**Starboard Durumu**\n` +
        `• Durum: ${cfg.enabled ? 'Açık' : 'Kapalı'}\n` +
        `• Kanal: ${cfg.channelId ? `<#${cfg.channelId}>` : 'Yok'}\n` +
        `• Eşik: ${cfg.threshold || 3}\n` +
        `• Emoji: ${cfg.emoji || '⭐'}`
      );
    }
    return message.reply('Kullanım: `.starboard <aç|kapat|kanal #kanal|eşik N|emoji :e:|durum>`');
  }
};
