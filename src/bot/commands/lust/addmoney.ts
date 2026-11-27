/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';

export const addmoney = {
  name: 'addmoney',
  description: 'Bir kullanıcıya coin ekler / çıkarır',
  usage: '.addmoney @kullanıcı <miktar>',
  category: 'economy',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const amount = parseInt(args[1]);

    if (!target) return message.reply('Bir kullanıcı etiketlemelisin.');
    if (amount === undefined || isNaN(amount) || amount === 0) return message.reply('Geçerli bir miktar belirtmelisin.');

    const guildId = message.guildId!;
    await prisma.economy.upsert({
      where: { guildId_userId: { guildId, userId: target.id } },
      update: amount > 0
        ? { balance: { increment: amount }, totalEarned: { increment: amount } }
        : { balance: { decrement: Math.abs(amount) }, totalSpent: { increment: Math.abs(amount) } },
      create: {
        guildId,
        userId: target.id,
        userName: target.user.tag,
        balance: amount,
        totalEarned: amount > 0 ? amount : 0,
        totalSpent: amount < 0 ? Math.abs(amount) : 0
      }
    });

    await message.reply(`✅ ${target.user.tag} için **${amount > 0 ? '+' : ''}${amount} coin** uygulandı.`);
  }
};
