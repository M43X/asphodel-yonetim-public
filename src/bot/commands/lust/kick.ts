/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const kick = {
  name: 'kick',
  description: 'Kullanıcıyı sunucudan atar',
  usage: '.kick @kullanıcı [sebep]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['KickMembers'],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');

    if (target.roles.highest.position >= message.member!.roles.highest.position) {
      return message.reply('Bu kullanıcıyı atamazsın.');
    }

    const reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';

    try {
      await target.kick(reason);
      await prisma.case.create({
        data: {
          guildId: message.guildId!,
          userId: target.id,
          userName: target.user.tag,
          moderatorId: message.author.id,
          moderator: message.author.tag,
          action: 'kick',
          reason,
        }
      });
      await logCommand(message, 'kick', [target.user.tag, reason], true);

      // Discord kick olayı guildMemberRemove + denetim kaydıyla kick-log kanalına yazılır.

      await message.reply(`${target.user.tag} sunucudan atıldı. Sebep: ${reason}`);
    } catch (error: any) {
      await message.reply('Atma işlemi sırasında hata oluştu.');
      await logCommand(message, 'kick', [target.user.tag, reason], false, error.message);
    }
  }
};
