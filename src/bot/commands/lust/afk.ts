/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { setAfk } from '../../utils/afk';

export const afk = {
  name: 'afk',
  description: 'AFK moduna geçer (sen etiketlenince sebep gösterilir)',
  usage: '.afk [sebep]',
  category: 'afk',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const reason = args.join(' ') || 'Sebep belirtilmedi';
    await setAfk(message, reason);
    await message.reply(`💤 AFK moduna geçtin. Sebep: **${reason}**`);
  }
};
