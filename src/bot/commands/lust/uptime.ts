/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const uptime = {
  name: 'uptime',
  description: 'Bot çalışma süresi',
  usage: '.uptime',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const uptime = process.uptime();
    const days = Math.floor(uptime / 86400);
    const hours = Math.floor((uptime % 86400) / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    const seconds = Math.floor(uptime % 60);

    await message.reply(`Bot çalışma süresi: ${days}g ${hours}s ${minutes}d ${seconds}sn`);
    await logCommand(message, 'uptime', [], true);
  }
};
