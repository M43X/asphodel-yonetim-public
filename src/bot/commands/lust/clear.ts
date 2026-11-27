/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const clear = {
  name: 'clear',
  description: 'Belirtilen miktarda mesajı siler',
  usage: '.clear <miktar>',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: ['ManageMessages'],
  execute: async (message: Message, args: string[]) => {
    const amount = parseInt(args[0]);
    if (!amount || amount < 1 || amount > 100) {
      return message.reply('1 ile 100 arasında bir sayı belirtmelisin.');
    }

    try {
      const channel = message.channel;
      if (!channel?.isTextBased()) {
        return message.reply('Bu komut sadece metin kanallarında kullanılabilir.');
      }
      const deleted = await (channel as any).bulkDelete(amount, true);
      await message.reply(`${deleted.size} mesaj silindi.`);
      await logCommand(message, 'clear', [amount.toString()], true);
    } catch (error: any) {
      await message.reply('Mesajlar silinirken hata oluştu. 14 günden eski mesajlar silinemez.');
      await logCommand(message, 'clear', [amount.toString()], false, error.message);
    }
  }
};
