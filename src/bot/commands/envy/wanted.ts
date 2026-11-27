/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { Wanted } from 'discord-image-generation';
import { logCommand } from '../../utils/helpers';

export const wanted = {
  name: 'wanted',
  description: 'Wanted poster oluşturur',
  usage: '.wanted @kullanıcı',
  category: 'image',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const target = message.mentions.members?.first() || message.member!;
    const avatar = target.user.displayAvatarURL({ size: 1024, extension: 'png' });

    try {
      const image = await new Wanted().getImage(avatar, '$');
      await message.reply({ files: [{ attachment: image, name: 'wanted.png' }] });
      await logCommand(message, 'wanted', [target.user.tag], true);
    } catch (error: any) {
      await message.reply('Wanted poster oluşturulurken hata oluştu.');
      await logCommand(message, 'wanted', [target.user.tag], false, error.message);
    }
  }
};
