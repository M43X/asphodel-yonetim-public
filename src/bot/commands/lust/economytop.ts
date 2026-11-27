/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../../database/prisma';

export const economytop = {
  name: 'economytop',
  description: 'En zengin 10 kullanıcıyı listeler',
  usage: '.economytop',
  category: 'economy',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const rows = await prisma.economy.findMany({
      where: { guildId: message.guildId! },
      orderBy: { balance: 'desc' },
      take: 10
    });

    const lines = rows.map((row, i) => `**${i + 1}.** ${row.userName} — \`${row.balance}\` coin`);
    const embed = new EmbedBuilder()
      .setTitle('💰 Ekonomi Lider Tablosu')
      .setDescription(lines.length ? lines.join('\n') : 'Henüz bakiye kaydı yok. `.daily` ile başlayabilirsin.')
      .setColor(0xF1C40F);

    await message.reply({ embeds: [embed] });
  }
};
