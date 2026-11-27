/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';
import { getEconomyConfig, getWallet, applyBalance, parseBet, formatCoin } from './economy-core';

type GameCtx = { message: Message; args: string[]; kind: string };

async function guard(ctx: GameCtx, maxKey: 'coinflipMaxBet' | 'slotMaxBet' | 'rouletteMaxBet' | 'diceMaxBet') {
  const { message } = ctx;
  const config = await getEconomyConfig(message.guildId!);
  if (!config.gamesEnabled) {
    await message.reply('🎮 Bu sunucuda oyunlar yönetici tarafından kapatılmış.');
    return null;
  }
  const wallet = await getWallet(message.guildId!, message.author.id, message.author.tag);
  return { config, wallet };
}

function gameEmbed(title: string, description: string, color: number, footer?: string) {
  const embed = new EmbedBuilder().setTitle(title).setDescription(description).setColor(color);
  if (footer) embed.setFooter({ text: footer });
  return embed;
}

/* ------------------------- Yazı-Tura ------------------------- */

export const coinflip = {
  name: 'coinflip',
  description: 'Yazı/tura bahis oyunu (1.9x kazanç)',
  usage: '.coinflip <miktar> <yazı|tura>',
  category: 'games',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const ctx: GameCtx = { message, args, kind: 'coinflip' };
    const state = await guard(ctx, 'coinflipMaxBet');
    if (!state) return;
    const { config, wallet } = state;

    const choice = (args[1] || '').toLocaleLowerCase('tr');
    if (choice !== 'yazi' && choice !== 'yazı' && choice !== 'tura') {
      return message.reply('Kullanım: `.coinflip <miktar> <yazı|tura>`');
    }
    const bet = parseBet(args[0], wallet.balance, config.coinflipMaxBet);
    if (bet.error) return message.reply(bet.error);

    const isYazi = choice.startsWith('yaz');
    const win = Math.random() < 0.5;
    const result = win ? (isYazi ? 'yazı' : 'tura') : (isYazi ? 'tura' : 'yazı');
    const payout = win ? Math.floor(bet.value! * 1.9) : -bet.value!;

    await applyBalance(message.guildId!, message.author.id, message.author.tag, payout, 'coinflip',
      `Bahis: ${bet.value} · Sonuç: ${result}`);

    const embed = gameEmbed('🪙 Yazı-Tura',
      `**${result.toUpperCase()}** geldi!\n${win ? `🎉 Kazandın: **+${payout}** ${config.currencyName}` : `😢 Kaybettin: **${payout}** ${config.currencyName}`}\nYeni bakiye: **${wallet.balance + payout}**`,
      win ? 0x2ECC71 : 0xE74C3C, `Bahis: ${bet.value} ${config.currencyName}`);
    await message.reply({ embeds: [embed] });
  }
};

/* ------------------------- Slot ------------------------- */

const SYMBOLS = ['🍒', '🍋', '🔔', '⭐', '💎', '7️⃣'];

export const slot = {
  name: 'slot',
  description: 'Slot makinesi (3 aynı 10x, 2 aynı 2x)',
  usage: '.slot <miktar>',
  category: 'games',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const ctx: GameCtx = { message, args, kind: 'slot' };
    const state = await guard(ctx, 'slotMaxBet');
    if (!state) return;
    const { config, wallet } = state;

    const bet = parseBet(args[0], wallet.balance, config.slotMaxBet);
    if (bet.error) return message.reply(bet.error);

    const reels = [0, 1, 2].map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
    const same3 = reels[0] === reels[1] && reels[1] === reels[2];
    const same2 = !same3 && (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]);
    const multiplier = same3 ? 10 : same2 ? 2 : 0;
    const payout = multiplier ? Math.floor(bet.value! * multiplier) - bet.value! : -bet.value!;
    const win = payout > 0;

    await applyBalance(message.guildId!, message.author.id, message.author.tag, payout, 'slot',
      `Bahis: ${bet.value} · ${reels.join(' ')} · x${multiplier}`);

    const embed = gameEmbed('🎰 Slot Makinesi',
      `┃ ${reels[0]} ┃ ${reels[1]} ┃ ${reels[2]} ┃\n\n` +
      (same3 ? `🎉 **Üç aynı! x10** — +${payout} ${config.currencyName}` :
       same2 ? `😊 **İki aynı x2** — +${payout} ${config.currencyName}` :
       `😢 Güle güle — ${payout} ${config.currencyName}`) +
      `\nYeni bakiye: **${wallet.balance + payout}**`,
      win ? 0x2ECC71 : 0xE74C3C, `Bahis: ${bet.value} · Semboller: ${SYMBOLS.join(' ')}`);
    await message.reply({ embeds: [embed] });
  }
};

/* ------------------------- Rulet ------------------------- */

const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

export const roulette = {
  name: 'roulette',
  description: 'Rulet (kırmızı/siyah 2x, yeşil 14x, sayı 36x)',
  usage: '.roulette <miktar> <kırmızı|siyah|yeşil|0-36>',
  category: 'games',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const ctx: GameCtx = { message, args, kind: 'roulette' };
    const state = await guard(ctx, 'rouletteMaxBet');
    if (!state) return;
    const { config, wallet } = state;

    const pick = (args[1] || '').toLocaleLowerCase('tr').replace(/ı/g, 'i');
    const numberPick = parseInt(pick, 10);
    const valid = ['kirmizi', 'siyah', 'yesil'].includes(pick) || (!isNaN(numberPick) && numberPick >= 0 && numberPick <= 36);
    if (!valid) return message.reply('Kullanım: `.roulette <miktar> <kırmızı|siyah|yeşil|0-36>`');

    const bet = parseBet(args[0], wallet.balance, config.rouletteMaxBet);
    if (bet.error) return message.reply(bet.error);

    const spun = Math.floor(Math.random() * 37);
    const color = spun === 0 ? 'yeşil' : RED.includes(spun) ? 'kırmızı' : 'siyah';
    const win = pick === color || numberPick === spun;
    const multiplier = pick === 'yesil' || numberPick === spun ? (numberPick === spun ? 36 : 14) : 2;
    const payout = win ? Math.floor(bet.value! * multiplier) - bet.value! : -bet.value!;

    await applyBalance(message.guildId!, message.author.id, message.author.tag, payout, 'roulette',
      `Bahis: ${bet.value} · Seçim: ${pick} · Sonuç: ${spun} ${color}`);

    const colorEmoji = color === 'kırmızı' ? '🔴' : color === 'siyah' ? '⚫' : '🟢';
    const embed = gameEmbed('🎡 Rulet',
      `Top **${spun}** ${colorEmoji} ${color} geldi.\n` +
      (win ? `🎉 **Kazandın x${multiplier}:** +${payout} ${config.currencyName}` : `😢 Kaybettin: ${payout} ${config.currencyName}`) +
      `\nYeni bakiye: **${wallet.balance + payout}**`,
      win ? 0x2ECC71 : 0xE74C3C, `Bahis: ${bet.value} · Seçim: ${pick}`);
    await message.reply({ embeds: [embed] });
  }
};

/* ------------------------- Zar Bahisi ------------------------- */

export const dice = {
  name: 'zar',
  description: 'İki zar bahisi (tahmin: toplam veya tek sayı)',
  usage: '.zar <miktar> <1-12|tek|çift>',
  category: 'games',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const ctx: GameCtx = { message, args, kind: 'dice' };
    const state = await guard(ctx, 'diceMaxBet');
    if (!state) return;
    const { config, wallet } = state;

    const pick = (args[1] || '').toLocaleLowerCase('tr').replace(/ı/g, 'i');
    const numberPick = parseInt(pick, 10);
    const valid = ['tek', 'cift'].includes(pick) || (!isNaN(numberPick) && numberPick >= 2 && numberPick <= 12);
    if (!valid) return message.reply('Kullanım: `.zar <miktar> <2-12|tek|çift>`');

    const bet = parseBet(args[0], wallet.balance, config.diceMaxBet);
    if (bet.error) return message.reply(bet.error);

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2;
    const win = pick === 'tek' ? total % 2 === 1 : pick === 'cift' ? total % 2 === 0 : numberPick === total;
    const multiplier = pick === 'tek' || pick === 'cift' ? 1.9 : total === numberPick ? 7 : 0;
    const payout = win ? Math.floor(bet.value! * multiplier) - bet.value! : -bet.value!;

    await applyBalance(message.guildId!, message.author.id, message.author.tag, payout, 'dice',
      `Bahis: ${bet.value} · Zarlar: ${d1}+${d2}=${total} · Tahmin: ${pick}`);

    const embed = gameEmbed('🎲 Zar Atışı',
      `🎲 **${d1} + ${d2} = ${total}**\n` +
      (win ? `🎉 Kazandın: +${payout} ${config.currencyName}` : `😢 Kaybettin: ${payout} ${config.currencyName}`) +
      `\nYeni bakiye: **${wallet.balance + payout}**`,
      win ? 0x2ECC71 : 0xE74C3C, `Bahis: ${bet.value} · Tahmin: ${pick}`);
    await message.reply({ embeds: [embed] });
  }
};

/* ------------------------- Oyun Geçmişi ------------------------- */

export const gamehistory = {
  name: 'oyungeçmişi',
  description: 'Son 10 oyun işlemini gösterir',
  usage: '.oyungeçmişi',
  category: 'games',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const logs = await prisma.economyLog.findMany({
      where: { guildId: message.guildId!, userId: message.author.id, type: { in: ['coinflip', 'slot', 'roulette', 'dice'] } },
      orderBy: { createdAt: 'desc' },
      take: 10
    });
    const lines = logs.map(l => `${l.amount >= 0 ? '🟢' : '🔴'} \`${l.type}\` ${l.amount >= 0 ? '+' : ''}${l.amount} — ${l.detail || '-'}`);
    const embed = gameEmbed('📜 Oyun Geçmişi',
      lines.length ? lines.join('\n') : 'Henüz oyun oynamadın.', 0x9B59B6);
    await message.reply({ embeds: [embed] });
  }
};
