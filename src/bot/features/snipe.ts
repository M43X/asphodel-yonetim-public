/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';

export const snipe = {
  name: 'snipe',
  description: 'Bu kanalda son silinen mesajı gösterir',
  usage: '.snipe',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const record = await prisma.snipe.findFirst({
      where: { guildId: message.guildId!, channelId: message.channelId },
      orderBy: { createdAt: 'desc' }
    });
    if (!record) return message.reply('Bu kanalda silinmiş mesaj bulunamadı.');

    const embed = new EmbedBuilder()
      .setTitle('🔍 Snipe')
      .setDescription(record.content || '_Mesaj içeriği yok (yalnızca ek vardı)._')
      .addFields(
        { name: 'Yazan', value: `${record.userName} (<@${record.userId}>)`, inline: true },
        { name: 'Kanal', value: `<#${record.channelId}>`, inline: true }
      )
      .setColor(0x95A5A6)
      .setFooter({ text: 'Son silinen mesaj' });
    if (record.attachments) embed.addFields({ name: 'Ekler', value: record.attachments.slice(0, 500) });
    await message.reply({ embeds: [embed] });
  }
};

export function setupSnipeEvents(client: Client) {
  client.on('messageDelete', async (message: any) => {
    if (message.author?.bot || !message.guild || !message.content && !message.attachments.size) return;
    try {
      await prisma.snipe.create({
        data: {
          guildId: message.guildId!,
          channelId: message.channelId,
          userId: message.author?.id || 'unknown',
          userName: message.author?.tag || 'unknown',
          content: message.content || null,
          attachments: message.attachments.size ? [...message.attachments.values()].map(a => a.url).join('\n') : null,
          createdAt: new Date().toISOString()
        }
      });
      // Eski kayıtları temizle (kanal başına son 50)
      const old = await prisma.snipe.findMany({
        where: { guildId: message.guildId!, channelId: message.channelId },
        orderBy: { createdAt: 'desc' },
        skip: 50,
        select: { id: true }
      });
      if (old.length) await prisma.snipe.deleteMany({ where: { id: { in: old.map(o => o.id) } } });
    } catch (e) {
      console.error('Snipe kaydı hatası:', e);
    }
  });
}
