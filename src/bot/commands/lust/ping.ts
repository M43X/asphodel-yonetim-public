/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const ping = {
  name: 'ping',
  description: 'Bot gecikmesini gösterir',
  usage: '.ping',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const sent = await message.reply('Pong!');
    const ping = sent.createdTimestamp - message.createdTimestamp;
    const apiPing = Math.round(message.client.ws.ping);
    await sent.edit(`Pong! Gecikme: ${ping}ms | API: ${apiPing}ms`);
    await logCommand(message, 'ping', [], true);
  }
};
