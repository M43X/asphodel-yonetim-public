/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../../database/prisma';

export const balance = {
  name: 'bakiye',
  description: 'Coin bakiyeni gösterir',
  usage: '.bakiye [@kullanıcı]',
  category: 'economy',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first() || message.member!;
    const economy = await prisma.economy.findUnique({
      where: { guildId_userId: { guildId: message.guildId!, userId: target.id } }
    });

    const embed = new EmbedBuilder()
      .setTitle(`💰 ${target.user.tag} - Bakiye`)
      .addFields(
        { name: 'Bakiye', value: `${economy?.balance || 0} coin`, inline: true },
        { name: 'Toplam Kazanım', value: `${economy?.totalEarned || 0} coin`, inline: true },
        { name: 'Toplam Harcama', value: `${economy?.totalSpent || 0} coin`, inline: true }
      )
      .setColor(0xF1C40F);
    await message.reply({ embeds: [embed] });
  }
};
