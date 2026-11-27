/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';
import { getGuildLogChannel } from '../../utils/helpers';

export const autorole = {
  name: 'autorole',
  description: 'Otomatik rol ayarlar',
  usage: '.autorole <@rol/off>',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageRoles'],
  execute: async (message: Message, args: string[]) => {
    const role = message.mentions.roles?.first();
    const setting = args[0]?.toLowerCase();

    if (!setting || setting === 'durum') {
      const guild = await prisma.guild.findUnique({
        where: { guildId: message.guildId! }
      });
      const autoRole = guild?.autoRole;
      if (autoRole) {
        const roleObj = message.guild!.roles.cache.get(autoRole);
        return message.reply(`Otomatik rol: ${roleObj?.name || 'Bulunamadı'}`);
      }
      return message.reply('Otomatik rol ayarlanmamış.');
    }

    if (setting === 'off' || setting === 'kapat') {
      await prisma.guild.update({
        where: { guildId: message.guildId! },
        data: { autoRole: null }
      });
      await logCommand(message, 'autorole', ['off'], true);
      return message.reply('Otomatik rol kapatıldı.');
    }

    if (!role) return message.reply('Bir rol belirtmelisin.');

    if (role.position >= message.guild!.members.me!.roles.highest.position) {
      return message.reply('Bu rolü otomatik rol olarak ayarlayamazsın.');
    }

    await prisma.guild.update({
      where: { guildId: message.guildId! },
      data: { autoRole: role.id }
    });

    const logChannelId = await getGuildLogChannel(message.guildId!);
    if (logChannelId) {
      const logChannel = message.guild!.channels.cache.get(logChannelId);
      if (logChannel?.isTextBased()) {
        await logChannel.send(`🎭 Otomatik rol ${role.name} olarak ayarlandı.`);
      }
    }

    await logCommand(message, 'autorole', [role.name], true);
    await message.reply(`Otomatik rol ${role.name} olarak ayarlandı.`);
  }
};
