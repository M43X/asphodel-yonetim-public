/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { Jail } from 'discord-image-generation';
import { logCommand } from '../../utils/helpers';

export const jail = {
  name: 'jail',
  description: 'Kullanıcıyı hapse atar',
  usage: '.jail @kullanıcı',
  category: 'image',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const target = message.mentions.members?.first() || message.member!;
    const avatar = target.user.displayAvatarURL({ size: 1024, extension: 'png' });

    try {
      const image = await new Jail().getImage(avatar);
      await message.reply({ files: [{ attachment: image, name: 'jail.png' }] });
      await logCommand(message, 'jail', [target.user.tag], true);
    } catch (error: any) {
      await message.reply('Jail görseli oluşturulurken hata oluştu.');
      await logCommand(message, 'jail', [target.user.tag], false, error.message);
    }
  }
};
