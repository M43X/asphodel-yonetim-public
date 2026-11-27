/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { clearGuildSettingsCache } from '../../utils/helpers';

export const setprefix = {
  name: 'setprefix',
  description: 'Bot prefixini değiştirir',
  usage: '.setprefix <prefix>',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const prefix = args[0];
    if (!prefix || prefix.length > 4) {
      return message.reply('Geçerli bir prefix belirtmelisin (en fazla 4 karakter).');
    }
    await prisma.guild.update({
      where: { guildId: message.guildId! },
      data: { prefix }
    });
    clearGuildSettingsCache(message.guildId!);
    await message.reply(`✅ Prefix \`${prefix}\` olarak ayarlandı. Örnek: \`${prefix}help\``);
  }
};
