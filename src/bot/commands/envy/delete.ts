/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { Delete } from 'discord-image-generation';
import { logCommand } from '../../utils/helpers';

export const deleteCmd = {
  name: 'delete',
  description: 'Delete meme oluşturur',
  usage: '.delete @kullanıcı',
  category: 'image',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const target = message.mentions.members?.first() || message.member!;
    const avatar = target.user.displayAvatarURL({ size: 1024, extension: 'png' });

    try {
      const image = await new Delete().getImage(avatar);
      await message.reply({ files: [{ attachment: image, name: 'delete.png' }] });
      await logCommand(message, 'delete', [target.user.tag], true);
    } catch (error: any) {
      await message.reply('Delete görseli oluşturulurken hata oluştu.');
      await logCommand(message, 'delete', [target.user.tag], false, error.message);
    }
  }
};
