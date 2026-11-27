/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';
import { getEconomyConfig } from './economy-core';

const NUM_FIELDS: Record<string, string> = {
  dailyreward: 'dailyReward', dailycooldown: 'dailyCooldown',
  workmin: 'workMin', workmax: 'workMax', workcooldown: 'workCooldown',
  coinflipmax: 'coinflipMaxBet', slotmax: 'slotMaxBet',
  rouletmax: 'rouletteMaxBet', diceMax: 'diceMaxBet', houseedge: 'houseEdge'
};

export const ekonomiAyar = {
  name: 'ekonomi-ayar',
  description: 'Ekonomi ve oyun ayarlarını yönetir',
  usage: '.ekonomi-ayar <ayar> <değer> (ayarlar: dailyreward, dailycooldown, workmin, workmax, workcooldown, coinflipmax, slotmax, rouletmax, diceMax, houseedge, oyunlar, para)',
  category: 'economy',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const config = await getEconomyConfig(guildId);
    const key = (args[0] || 'durum').toLocaleLowerCase('tr');

    if (key === 'durum') {
      const embed = new EmbedBuilder()
        .setTitle('⚙️ Ekonomi Ayarları')
        .addFields(
          { name: 'Para Birimi', value: config.currencyName, inline: true },
          { name: 'Oyunlar', value: config.gamesEnabled ? 'Açık' : 'Kapalı', inline: true },
          { name: 'Günlük Ödül', value: `${config.dailyReward} (${config.dailyCooldown}sn)`, inline: true },
          { name: 'Çalışma', value: `${config.workMin}-${config.workMax} (${config.workCooldown}sn)`, inline: true },
          { name: 'Bahis Limitleri', value: `Yazı-Tura: ${config.coinflipMaxBet} · Slot: ${config.slotMaxBet} · Rulet: ${config.rouletteMaxBet} · Zar: ${config.diceMaxBet}`, inline: false },
          { name: 'Kasa Avantajı', value: `%${config.houseEdge}`, inline: true }
        )
        .setColor(0xF1C40F);
      return message.reply({ embeds: [embed] });
    }

    if (key === 'oyunlar') {
      const enabled = !config.gamesEnabled;
      await prisma.economyConfig.update({ where: { guildId }, data: { gamesEnabled: enabled, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Oyunlar **${enabled ? 'açıldı' : 'kapatıldı'}**.`);
    }

    if (key === 'para') {
      const value = args[1];
      if (!value) return message.reply('Bir para birimi adı belirtmelisin.');
      await prisma.economyConfig.update({ where: { guildId }, data: { currencyName: value.slice(0, 20), updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Para birimi **${value}** olarak ayarlandı.`);
    }

    const field = NUM_FIELDS[key];
    if (!field) return message.reply('Geçersiz ayar. `.ekonomi-ayar durum` ile ayarları gör.');
    const value = parseInt(args[1], 10);
    if (isNaN(value) || value < 0) return message.reply('Geçerli bir sayı belirtmelisin.');
    await prisma.economyConfig.update({ where: { guildId }, data: { [field]: value, updatedAt: new Date().toISOString() } });
    return message.reply(`✅ \`${key}\` = **${value}** olarak ayarlandı.`);
  }
};

export const ekonomiLog = {
  name: 'ekonomi-log',
  description: 'Son 15 ekonomi işlemini gösterir',
  usage: '.ekonomi-log [@kullanıcı]',
  category: 'economy',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.users.first();
    const logs = await prisma.economyLog.findMany({
      where: { guildId: message.guildId!, ...(target ? { userId: target.id } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 15
    });
    const lines = logs.map(l => {
      const date = Number.isNaN(Date.parse(l.createdAt)) ? '' : new Date(l.createdAt).toLocaleString('tr-TR');
      return `${l.amount >= 0 ? '🟢' : '🔴'} \`${l.type}\` **${l.amount >= 0 ? '+' : ''}${l.amount}** — ${l.userName} — ${date}`;
    });
    const embed = new EmbedBuilder()
      .setTitle('💰 Ekonomi Logları')
      .setDescription(lines.length ? lines.join('\n') : 'Henüz işlem kaydı yok.')
      .setColor(0xF1C40F);
    await message.reply({ embeds: [embed] });
  }
};
