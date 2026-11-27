/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { logCommand } from '../../utils/helpers';
import { showHelp } from '../../features/help-ui';

export const help = {
  name: 'help',
  description: 'Komut listesini gösterir',
  usage: '.help [komut]',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    await showHelp(message, args);
    await logCommand(message, 'help', args, true);
  }
};
