/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const logchannel = {
  name: 'logchannel',
  description: 'Log kanalını ayarlar',
  usage: '.logchannel <#kanal/off>',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageChannels'],
  execute: async (message: Message, args: string[]) => {
    const channel = message.mentions.channels?.first();
    const setting = args[0]?.toLowerCase();

    if (!setting || setting === 'durum') {
      const guild = await prisma.guild.findUnique({
        where: { guildId: message.guildId! }
      });
      const logChannel = guild?.logChannel;
      if (logChannel) {
        const channelObj = message.guild!.channels.cache.get(logChannel);
        return message.reply(`Log kanalı: ${channelObj?.name || 'Bulunamadı'}`);
      }
      return message.reply('Log kanalı ayarlanmamış.');
    }

    if (setting === 'off' || setting === 'kapat') {
      await prisma.guild.update({
        where: { guildId: message.guildId! },
        data: { logChannel: null }
      });
      await logCommand(message, 'logchannel', ['off'], true);
      return message.reply('Log kanalı kapatıldı.');
    }

    if (!channel?.isTextBased()) {
      return message.reply('Geçerli bir metin kanalı belirtmelisin.');
    }

    const channelName = (channel as any).name;
    await prisma.guild.update({
      where: { guildId: message.guildId! },
      data: { logChannel: channel.id }
    });

    await logCommand(message, 'logchannel', [channelName], true);
    await message.reply(`Log kanalı ${channelName} olarak ayarlandı.`);
  }
};
