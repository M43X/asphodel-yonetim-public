/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const serverinfo = {
  name: 'serverinfo',
  description: 'Sunucu bilgilerini gösterir',
  usage: '.serverinfo',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const guild = message.guild!;
    const embed = new EmbedBuilder()
      .setTitle(guild.name)
      .setThumbnail(guild.iconURL({ size: 256 }))
      .addFields(
        { name: 'Sunucu ID', value: guild.id, inline: true },
        { name: 'Sahip', value: guild.ownerId, inline: true },
        { name: 'Üye Sayısı', value: guild.memberCount.toString(), inline: true },
        { name: 'Kanal Sayısı', value: guild.channels.cache.size.toString(), inline: true },
        { name: 'Rol Sayısı', value: guild.roles.cache.size.toString(), inline: true },
        { name: 'Oluşturma', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true }
      )
      .setColor(0x5865F2)
      .setTimestamp();

    await message.reply({ embeds: [embed] });
    await logCommand(message, 'serverinfo', [], true);
  }
};
