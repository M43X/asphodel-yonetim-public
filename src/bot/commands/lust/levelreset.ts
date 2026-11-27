/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const levelreset = {
  name: 'levelreset',
  description: 'Kullanıcının seviyesini sıfırlar',
  usage: '.levelreset @kullanıcı',
  category: 'levels',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');

    try {
      await prisma.userLevel.update({
        where: {
          guildId_userId: {
            guildId: message.guildId!,
            userId: target.id
          }
        },
        data: { xp: 0, level: 1, messages: 0 }
      });

      await logCommand(message, 'levelreset', [target.user.tag], true);
      await message.reply(`${target.user.tag} seviyesi sıfırlandı.`);
    } catch (error: any) {
      await message.reply('Seviye sıfırlama sırasında hata oluştu.');
      await logCommand(message, 'levelreset', [target.user.tag], false, error.message);
    }
  }
};
