/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const unmute = {
  name: 'unmute',
  description: 'Kullanıcının susturmasını kaldırır',
  usage: '.unmute @kullanıcı',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ModerateMembers'],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');

    try {
      await target.timeout(null);
      await prisma.case.create({
        data: {
          guildId: message.guildId!,
          userId: target.id,
          userName: target.user.tag,
          moderatorId: message.author.id,
          moderator: message.author.tag,
          action: 'unmute',
          reason: 'Susturma kaldırıldı',
        }
      });
      await logCommand(message, 'unmute', [target.user.tag], true);

      // Susturma kaldırma olayı guildMemberUpdate üzerinden ceza-log kanalına yazılır.

      await message.reply(`${target.user.tag} susturması kaldırıldı.`);
    } catch (error: any) {
      await message.reply('Susturma kaldırma sırasında hata oluştu.');
      await logCommand(message, 'unmute', [target.user.tag], false, error.message);
    }
  }
};
