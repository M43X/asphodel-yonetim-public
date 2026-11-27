/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const cat = {
  name: 'cat',
  description: 'Rastgele kedi fotoğrafı gönderir',
  usage: '.cat',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    try {
      const res = await fetch('https://api.thecatapi.com/v1/images/search');
      const data = await res.json() as any[];
      const image = data[0]?.url;
      if (image) {
        await message.reply(image);
      } else {
        await message.reply('Kedi fotoğrafı bulunamadı.');
      }
      await logCommand(message, 'cat', [], true);
    } catch {
      await message.reply('Kedi fotoğrafı alınırken hata oluştu.');
      await logCommand(message, 'cat', [], false, 'API error');
    }
  }
};
