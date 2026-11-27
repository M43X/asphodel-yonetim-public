/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { formatDuration } from '../../utils/helpers';
import { getEconomyConfig, getWallet, applyBalance } from '../../features/economy-core';

export const work = {
  name: 'work',
  description: 'Çalışıp coin kazanır',
  usage: '.work',
  category: 'economy',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const config = await getEconomyConfig(guildId);
    const wallet = await getWallet(guildId, message.author.id, message.author.tag);
    const now = Date.now();

    if (wallet.lastWork) {
      const remaining = config.workCooldown * 1000 - (now - Date.parse(wallet.lastWork));
      if (remaining > 0) {
        return message.reply(`⏳ Tekrar çalışmak için **${formatDuration(remaining)}** beklemelisin.`);
      }
    }

    const min = Math.min(config.workMin, config.workMax);
    const max = Math.max(config.workMin, config.workMax);
    const earned = Math.floor(Math.random() * (max - min + 1)) + min;

    await applyBalance(guildId, message.author.id, message.author.tag, earned, 'work', 'Çalışma ödülü');
    await prisma.economy.update({
      where: { id: wallet.id },
      data: { lastWork: new Date(now).toISOString() }
    });

    await message.reply(`💼 Çalıştın ve **${earned} ${config.currencyName}** kazandın. Yeni bakiye: **${wallet.balance + earned}**`);
  }
};
