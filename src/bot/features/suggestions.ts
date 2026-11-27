/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';

async function getConfig(guildId: string) {
  let config = await prisma.suggestionConfig.findUnique({ where: { guildId } });
  if (!config) config = await prisma.suggestionConfig.create({ data: { guildId } });
  return config;
}

export const oneriAyar = {
  name: 'oneri-ayar',
  description: 'Öneri kanalını ayarlar',
  usage: '.oneri-ayar <#kanal|off>',
  category: 'suggestions',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const channel = message.mentions.channels.first();
    const raw = args[0];
    let channelId: string | null = null;
    if (channel) channelId = channel.id;
    else if (raw && raw !== 'off' && /^\d{15,20}$/.test(raw)) channelId = raw;
    else if (raw !== 'off') return message.reply('Kullanım: `.oneri-ayar <#kanal|off>`');

    await prisma.suggestionConfig.upsert({
      where: { guildId: message.guildId! },
      update: { channelId, enabled: !!channelId },
      create: { guildId: message.guildId!, channelId, enabled: !!channelId }
    });
    await message.reply(channelId ? `✅ Öneri kanalı <#${channelId}> olarak ayarlandı.` : '✅ Öneri sistemi kapatıldı.');
  }
};

export const oneri = {
  name: 'öneri',
  description: 'Bir öneri gönderir (öneri kanalına iletilir)',
  usage: '.öneri <metin>',
  category: 'suggestions',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const text = args.join(' ').trim();
    if (!text) return message.reply('Bir öneri yazmalısın.');

    const config = await getConfig(message.guildId!);
    const record = await prisma.suggestion.create({
      data: {
        guildId: message.guildId!, userId: message.author.id,
        userName: message.author.tag, text: text.slice(0, 1000),
        status: 'pending', createdAt: new Date().toISOString()
      }
    });

    if (config.enabled && config.channelId) {
      const channel = message.guild?.channels.cache.get(config.channelId);
      if (channel?.isTextBased()) {
        const embed = new EmbedBuilder()
          .setTitle('💡 Yeni Öneri')
          .setDescription(text)
          .setColor(0xF1C40F)
          .addFields(
            { name: 'Öneren', value: `${message.author} (${message.author.id})`, inline: true },
            { name: 'Durum', value: 'Beklemede', inline: true }
          )
          .setFooter({ text: `Öneri ID: ${record.id}` });
        const sent = await (channel as any).send({ embeds: [embed] }).catch(() => null);
        if (sent) {
          await Promise.all([
            sent.react('✅').catch(() => {}),
            sent.react('❌').catch(() => {})
          ]);
          await prisma.suggestion.update({ where: { id: record.id }, data: { messageId: sent.id } });
        }
      }
    }
    await message.reply('✅ Önerin kaydedildi. Yetkililer değerlendirecek.');
  }
};

export const oneriDurum = {
  name: 'oneri-durum',
  description: 'Öneriyi onaylar/reddeder',
  usage: '.oneri-durum <öneri ID> <onay|red>',
  category: 'suggestions',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const id = args[0];
    const decision = (args[1] || '').toLocaleLowerCase('tr');
    if (!id || !['onay', 'red', 'approve', 'reject'].includes(decision)) {
      return message.reply('Kullanım: `.oneri-durum <öneri ID> <onay|red>`');
    }
    const suggestion = await prisma.suggestion.findFirst({
      where: { guildId: message.guildId!, id: { contains: id } }
    });
    if (!suggestion) return message.reply('Öneri bulunamadı.');

    const status = decision === 'onay' || decision === 'approve' ? 'approved' : 'rejected';
    await prisma.suggestion.update({ where: { id: suggestion.id }, data: { status } });

    if (suggestion.messageId) {
      const config = await getConfig(message.guildId!);
      const channel = config.channelId ? message.guild?.channels.cache.get(config.channelId) : null;
      if (channel?.isTextBased()) {
        const msg = await (channel as any).messages.fetch(suggestion.messageId).catch(() => null);
        if (msg) {
          const embed = EmbedBuilder.from(msg.embeds[0] || {})
            .setColor(status === 'approved' ? 0x2ECC71 : 0xE74C3C);
          const fields = [...(msg.embeds[0]?.fields || [])].map((f: any) =>
            f.name === 'Durum' ? { name: 'Durum', value: status === 'approved' ? '✅ Onaylandı' : '❌ Reddedildi', inline: true } : f
          );
          if (!fields.some((f: any) => f.name === 'Durum')) {
            fields.push({ name: 'Durum', value: status === 'approved' ? '✅ Onaylandı' : '❌ Reddedildi', inline: true });
          }
          embed.setFields(fields as any);
          await msg.edit({ embeds: [embed] }).catch(() => {});
        }
      }
    }
    await message.reply(`✅ Öneri **${status === 'approved' ? 'onaylandı' : 'reddedildi'}**.`);
  }
};
