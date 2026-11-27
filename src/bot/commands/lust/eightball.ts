/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { logCommand } from '../../utils/helpers';

const responses = [
  'Kesinlikle.', 'Kesinlikle hayır.', 'Büyük ihtimalle.', 'Belki.', 'İşaretler evet.',
  'Gizli cevaplar evet diyor.', 'Buna güvenme.', 'Kaynaklar hayır diyor.',
  'Hayır.', 'Görünümler karışık.', 'Daha sonra sor.', 'Şu anda tahmin edemem.',
  'Şimdi söylemesem daha iyi.', 'Evet.', 'Hayır.', 'Emin değilim.', 'Belki.'
];

export const eightball = {
  name: '8ball',
  description: 'Sihirli 8-top',
  usage: '.8ball <soru>',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const question = args.join(' ');
    if (!question) return message.reply('Bir soru sormalısın.');

    const answer = responses[Math.floor(Math.random() * responses.length)];
    await message.reply(`🎱 ${answer}`);
    await logCommand(message, '8ball', [question], true);
  }
};
