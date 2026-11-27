/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { formatDuration } from '../../utils/helpers';
import { getEconomyConfig, getWallet, applyBalance } from '../../features/economy-core';

export const daily = {
  name: 'daily',
  description: 'Günlük coin ödülü alır',
  usage: '.daily',
  category: 'economy',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const config = await getEconomyConfig(guildId);
    const wallet = await getWallet(guildId, message.author.id, message.author.tag);
    const now = Date.now();

    if (wallet.lastDaily) {
      const remaining = config.dailyCooldown * 1000 - (now - Date.parse(wallet.lastDaily));
      if (remaining > 0) {
        return message.reply(`⏳ Günlük ödül için **${formatDuration(remaining)}** beklemelisin.`);
      }
    }

    await applyBalance(guildId, message.author.id, message.author.tag, config.dailyReward, 'daily', 'Günlük ödül');
    await prisma.economy.update({
      where: { id: wallet.id },
      data: { lastDaily: new Date(now).toISOString() }
    });

    await message.reply(`🎁 Günlük ödülün: **${config.dailyReward} ${config.currencyName}**. Yeni bakiye: **${wallet.balance + config.dailyReward}**`);
  }
};
