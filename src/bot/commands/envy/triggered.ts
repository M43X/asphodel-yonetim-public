/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { Triggered } from 'discord-image-generation';
import { logCommand } from '../../utils/helpers';

export const triggered = {
  name: 'triggered',
  description: 'Triggered GIF oluşturur',
  usage: '.triggered @kullanıcı',
  category: 'image',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const target = message.mentions.members?.first() || message.member!;
    const avatar = target.user.displayAvatarURL({ size: 1024, extension: 'png' });

    try {
      const image = await new Triggered().getImage(avatar);
      await message.reply({ files: [{ attachment: image, name: 'triggered.gif' }] });
      await logCommand(message, 'triggered', [target.user.tag], true);
    } catch (error: any) {
      await message.reply('Triggered GIF oluşturulurken hata oluştu.');
      await logCommand(message, 'triggered', [target.user.tag], false, error.message);
    }
  }
};
