/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const ban = {
  name: 'ban',
  description: 'Kullanıcıyı sunucudan yasaklar',
  usage: '.ban @kullanıcı [sebep]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['BanMembers'],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');

    if (target.roles.highest.position >= message.member!.roles.highest.position) {
      return message.reply('Bu kullanıcıyı yasaklayamazsın.');
    }

    const reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';

    try {
      await target.ban({ reason });
      await prisma.case.create({
        data: {
          guildId: message.guildId!,
          userId: target.id,
          userName: target.user.tag,
          moderatorId: message.author.id,
          moderator: message.author.tag,
          action: 'ban',
          reason,
        }
      });
      await prisma.commandLog.create({
        data: {
          guildId: message.guildId!,
          userId: message.author.id,
          userName: message.author.tag,
          commandName: 'ban',
          args: `${target.user.tag} ${reason}`,
          success: true,
        }
      });

      // Discord ban olayı guildBanAdd tarafından ban-log kanalına yazılır; burada tekrar loglanmaz.

      await message.reply(`${target.user.tag} yasaklandı. Sebep: ${reason}`);
    } catch (error: any) {
      await message.reply('Yasaklama sırasında hata oluştu.');
      await prisma.commandLog.create({
        data: {
          guildId: message.guildId!,
          userId: message.author.id,
          userName: message.author.tag,
          commandName: 'ban',
          args: args.join(' '),
          success: false,
          error: error.message,
        }
      });
    }
  }
};
