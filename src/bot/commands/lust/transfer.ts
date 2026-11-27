/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';

export const transfer = {
  name: 'transfer',
  description: 'Başka bir kullanıcıya coin gönderir',
  usage: '.transfer @kullanıcı <miktar>',
  category: 'economy',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const amount = parseInt(args[1]);

    if (!target) return message.reply('Bir kullanıcı etiketlemelisin.');
    if (!amount || amount <= 0) return message.reply('Geçerli bir miktar belirtmelisin.');
    if (target.id === message.author.id) return message.reply('Kendine coin gönderemezsin.');

    const guildId = message.guildId!;
    const sender = await prisma.economy.findUnique({
      where: { guildId_userId: { guildId, userId: message.author.id } }
    });

    if (!sender || sender.balance < amount) {
      return message.reply(`Yetersiz bakiye. Bakiyen: **${sender?.balance || 0} coin**`);
    }

    await prisma.economy.upsert({
      where: { guildId_userId: { guildId, userId: target.id } },
      update: {
        balance: { increment: amount },
        totalEarned: { increment: amount }
      },
      create: {
        guildId,
        userId: target.id,
        userName: target.user.tag,
        balance: amount,
        totalEarned: amount
      }
    });

    await prisma.economy.update({
      where: { id: sender.id },
      data: { balance: { decrement: amount }, totalSpent: { increment: amount } }
    });

    await message.reply(`💸 ${target.user.tag} kullanıcısına **${amount} coin** gönderdin.`);
  }
};
