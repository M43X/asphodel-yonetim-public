/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const userinfo = {
  name: 'userinfo',
  description: 'Kullanıcı bilgilerini gösterir',
  usage: '.userinfo [@kullanıcı]',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first() || message.member;
    const user = target.user;
    const member = target;

    const embed = new EmbedBuilder()
      .setTitle(`${user.tag} Bilgileri`)
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: 'ID', value: user.id, inline: true },
        { name: 'Hesap Oluşturma', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: 'Sunucuya Katılma', value: `<t:${Math.floor(member.joinedTimestamp! / 1000)}:R>`, inline: true },
        { name: 'Roller', value: member.roles.cache.map(r => r).filter(r => r.id !== message.guild!.id).join(', ') || 'Yok', inline: false }
      )
      .setColor(0x5865F2)
      .setTimestamp();

    await message.reply({ embeds: [embed] });
    await logCommand(message, 'userinfo', [user.tag], true);
  }
};
