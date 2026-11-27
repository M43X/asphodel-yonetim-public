/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const roll = {
  name: 'roll',
  description: 'Zar atar',
  usage: '.roll [maksimum]',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const max = parseInt(args[0]) || 100;
    const result = Math.floor(Math.random() * max) + 1;
    await message.reply(`🎲 Zar sonucu: **${result}** (1-${max})`);
    await logCommand(message, 'roll', [max.toString()], true);
  }
};
