/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const avatar = {
  name: 'avatar',
  description: 'Kullanıcının avatarını gösterir',
  usage: '.avatar [@kullanıcı]',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first() || message.member;
    const user = target.user;
    const avatarUrl = user.displayAvatarURL({ size: 1024, extension: 'png' });

    await message.reply(`${user.tag} avatarı:\n${avatarUrl}`);
    await logCommand(message, 'avatar', [user.tag], true);
  }
};
