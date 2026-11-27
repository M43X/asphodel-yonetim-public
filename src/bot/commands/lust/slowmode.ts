/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';
import { getGuildLogChannel } from '../../utils/helpers';

export const slowmode = {
  name: 'slowmode',
  description: 'Kanal yavaş modunu ayarlar',
  usage: '.slowmode <saniye>',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ManageChannels'],
  execute: async (message: Message, args: string[]) => {
    const seconds = parseInt(args[0]) || 0;
    if (seconds < 0 || seconds > 21600) {
      return message.reply('0 ile 21600 (6 saat) arasında bir süre belirtmelisin.');
    }

    try {
      if (!message.channel?.isTextBased()) {
        return message.reply('Bu komut sadece metin kanallarında kullanılabilir.');
      }
      const channel = message.channel as any;
      const channelName = channel.name;
      await channel.setRateLimitPerUser(seconds);
      await logCommand(message, 'slowmode', [seconds.toString()], true);

      const logChannelId = await getGuildLogChannel(message.guildId!);
      if (logChannelId) {
        const logChannel = message.guild!.channels.cache.get(logChannelId);
        if (logChannel?.isTextBased()) {
          await logChannel.send(`🐢 ${channelName} kanalında yavaş mod ${seconds === 0 ? 'kapatıldı' : seconds + 'saniye olarak ayarlandı'}.`);
        }
      }

      await message.reply(`Yavaş mod ${seconds === 0 ? 'kapatıldı' : seconds + ' saniye olarak ayarlandı'}.`);
    } catch (error: any) {
      await message.reply('Yavaş mod ayarlanırken hata oluştu.');
      await logCommand(message, 'slowmode', [seconds.toString()], false, error.message);
    }
  }
};
