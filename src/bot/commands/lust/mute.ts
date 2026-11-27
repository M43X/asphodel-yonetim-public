/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const mute = {
  name: 'mute',
  description: 'Kullanıcıyı susturur (timeout)',
  usage: '.mute @kullanıcı [süre_dakika] [sebep]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ModerateMembers'],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');

    const durationMinutes = parseInt(args[1]) || 10;
    const reason = args.slice(2).join(' ') || 'Sebep belirtilmedi';
    const durationMs = durationMinutes * 60 * 1000;

    if (durationMinutes > 40320) {
      return message.reply('Süre en fazla 28 gün (40320 dakika) olabilir.');
    }

    try {
      await target.timeout(durationMs, reason);
      await prisma.case.create({
        data: {
          guildId: message.guildId!,
          userId: target.id,
          userName: target.user.tag,
          moderatorId: message.author.id,
          moderator: message.author.tag,
          action: 'mute',
          reason: `${reason} (${durationMinutes}dk)`,
          duration: `${durationMinutes} dakika`,
        }
      });
      await logCommand(message, 'mute', [target.user.tag, `${durationMinutes}`, reason], true);

      // Timeout olayı guildMemberUpdate üzerinden ceza-log kanalına yazılır; tekrar loglanmaz.

      await message.reply(`${target.user.tag} susturuldu (${durationMinutes} dakika). Sebep: ${reason}`);
    } catch (error: any) {
      await message.reply('Susturma işlemi sırasında hata oluştu.');
      await logCommand(message, 'mute', [target.user.tag, `${durationMinutes}`, reason], false, error.message);
    }
  }
};
