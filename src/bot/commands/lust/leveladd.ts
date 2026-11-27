/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const leveladd = {
  name: 'leveladd',
  description: 'Kullanıcıya XP ekler',
  usage: '.leveladd @kullanıcı <xp>',
  category: 'levels',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const xp = parseInt(args[1]);

    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');
    if (isNaN(xp) || xp <= 0) return message.reply('Geçerli bir XP miktarı belirtmelisin.');

    try {
      const userLevel = await prisma.userLevel.upsert({
        where: {
          guildId_userId: {
            guildId: message.guildId!,
            userId: target.id
          }
        },
        update: { xp: { increment: xp } },
        create: {
          guildId: message.guildId!,
          userId: target.id,
          userName: target.user.tag,
          xp
        }
      });

      await logCommand(message, 'leveladd', [target.user.tag, xp.toString()], true);
      await message.reply(`${target.user.tag} kullanıcısına ${xp} XP eklendi. Yeni XP: ${userLevel.xp}`);
    } catch (error: any) {
      await message.reply('XP eklenirken hata oluştu.');
      await logCommand(message, 'leveladd', [target.user.tag, xp.toString()], false, error.message);
    }
  }
};
