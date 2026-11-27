/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const leaderboard = {
  name: 'leaderboard',
  description: 'Seviye lider tablosunu gösterir',
  usage: '.leaderboard',
  category: 'levels',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    try {
      const topUsers = await prisma.userLevel.findMany({
        where: { guildId: message.guildId! },
        orderBy: { xp: 'desc' },
        take: 10
      });

      if (topUsers.length === 0) {
        return message.reply('Lider tablosu boş.');
      }

      const description = await Promise.all(
        topUsers.map(async (user, index) => {
          const member = await message.guild!.members.fetch(user.userId).catch(() => null);
          const name = member?.user.tag || user.userName;
          return `${index + 1}. **${name}** - Seviye ${user.level} (${user.xp} XP)`;
        })
      );

      const embed = new EmbedBuilder()
        .setTitle('Seviye Lider Tablosu')
        .setDescription(description.join('\n'))
        .setColor(0x5865F2)
        .setTimestamp();

      await message.reply({ embeds: [embed] });
      await logCommand(message, 'leaderboard', [], true);
    } catch (error: any) {
      await message.reply('Lider tablosu yüklenirken hata oluştu.');
      await logCommand(message, 'leaderboard', [], false, error.message);
    }
  }
};
