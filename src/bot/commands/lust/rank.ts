/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const rank = {
  name: 'rank',
  description: 'Seviye ve XP bilgilerini gösterir',
  usage: '.rank [@kullanıcı]',
  category: 'levels',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first() || message.member!;
    const userId = target.id;

    try {
      const userLevel = await prisma.userLevel.findUnique({
        where: {
          guildId_userId: {
            guildId: message.guildId!,
            userId
          }
        }
      });

      if (!userLevel) {
        return message.reply('Bu kullanıcının seviye bilgisi bulunmuyor.');
      }

      const xpNeeded = userLevel.level * 100;
      const embed = new EmbedBuilder()
        .setTitle(`${target.user.tag} Seviye Bilgisi`)
        .setThumbnail(target.user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: 'Seviye', value: userLevel.level.toString(), inline: true },
          { name: 'XP', value: `${userLevel.xp} / ${xpNeeded}`, inline: true },
          { name: 'Mesaj Sayısı', value: userLevel.messages.toString(), inline: true }
        )
        .setColor(0x5865F2)
        .setTimestamp();

      await message.reply({ embeds: [embed] });
      await logCommand(message, 'rank', [target.user.tag], true);
    } catch (error: any) {
      await message.reply('Seviye bilgileri alınırken hata oluştu.');
      await logCommand(message, 'rank', [target.user.tag], false, error.message);
    }
  }
};
