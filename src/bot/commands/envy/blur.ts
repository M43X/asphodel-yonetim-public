/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { Blur } from 'discord-image-generation';
import { logCommand } from '../../utils/helpers';

export const blur = {
  name: 'blur',
  description: 'Kullanıcının avatarını bulanıklaştırır',
  usage: '.blur @kullanıcı',
  category: 'image',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const target = message.mentions.members?.first() || message.member!;
    const avatar = target.user.displayAvatarURL({ size: 1024, extension: 'png' });

    try {
      const image = await new Blur().getImage(avatar);
      await message.reply({ files: [{ attachment: image, name: 'blur.png' }] });
      await logCommand(message, 'blur', [target.user.tag], true);
    } catch (error: any) {
      await message.reply('Bulanıklaştırma sırasında hata oluştu.');
      await logCommand(message, 'blur', [target.user.tag], false, error.message);
    }
  }
};
