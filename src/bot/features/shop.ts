/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';
import { getEconomyConfig, getWallet, applyBalance, formatCoin } from './economy-core';

export const market = {
  name: 'market',
  description: 'Satın alınabilir ürünleri listeler',
  usage: '.market',
  category: 'shop',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const config = await getEconomyConfig(message.guildId!);
    const items = await prisma.shopItem.findMany({
      where: { guildId: message.guildId!, active: true },
      orderBy: { price: 'asc' }
    });

    const lines = items.map((it, i) =>
      `**${i + 1}.** ${it.emoji || '📦'} **${it.name}** — \`${it.price}\` ${config.currencyName}${it.description ? ` — ${it.description}` : ''}`
    );

    const embed = new EmbedBuilder()
      .setTitle('🛒 Sunucu Marketi')
      .setDescription(lines.length ? lines.join('\n') : 'Henüz ürün eklenmemiş. Yönetici `.urun-ekle` ile ürün ekleyebilir.')
      .setColor(0xF39C12)
      .setFooter({ text: 'Satın almak için: .satinal <ürün adı>' });
    await message.reply({ embeds: [embed] });
  }
};

export const satinal = {
  name: 'satinal',
  description: 'Marketten ürün satın alır',
  usage: '.satinal <ürün adı>',
  category: 'shop',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const name = args.join(' ').toLocaleLowerCase('tr');
    if (!name) return message.reply('Bir ürün adı belirtmelisin.');

    const config = await getEconomyConfig(message.guildId!);
    const item = await prisma.shopItem.findFirst({
      where: { guildId: message.guildId!, active: true, name: { contains: name } }
    });
    if (!item) return message.reply('Bu ürün bulunamadı. `.market` ile ürünleri görebilirsin.');

    const wallet = await getWallet(message.guildId!, message.author.id, message.author.tag);
    if (wallet.balance < item.price) {
      return message.reply(`Yetersiz bakiye. Bu ürün **${item.price}** ${config.currencyName}, bakiyen **${wallet.balance}**.`);
    }

    await applyBalance(message.guildId!, message.author.id, message.author.tag, -item.price, 'shop', `Satın alındı: ${item.name}`);
    await prisma.inventory.upsert({
      where: { guildId_userId_itemId: { guildId: message.guildId!, userId: message.author.id, itemId: item.id } },
      update: { quantity: { increment: 1 } },
      create: { guildId: message.guildId!, userId: message.author.id, itemId: item.id }
    });

    if (item.roleId) {
      const role = message.guild?.roles.cache.get(item.roleId);
      if (role) await message.member?.roles.add(role).catch(() => {});
    }

    await message.reply(`✅ **${item.name}** satın alındı${item.roleId ? ' ve rolün verildi' : ''}. Envanter: \`.envanter\``);
  }
};

export const envanter = {
  name: 'envanter',
  description: 'Envanterini gösterir',
  usage: '.envanter [@kullanıcı]',
  category: 'shop',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first() || message.member!;
    const rows = await prisma.inventory.findMany({
      where: { guildId: message.guildId!, userId: target.id }
    });

    const lines: string[] = [];
    for (const row of rows) {
      const item = await prisma.shopItem.findUnique({ where: { id: row.itemId } });
      if (item) lines.push(`${item.emoji || '📦'} **${item.name}** x${row.quantity}`);
    }

    const embed = new EmbedBuilder()
      .setTitle(`🎒 ${target.user.tag} Envanteri`)
      .setDescription(lines.length ? lines.join('\n') : 'Envanterin boş. `.market` ile ürünleri gör.')
      .setColor(0x3498DB);
    await message.reply({ embeds: [embed] });
  }
};

export const urunEkle = {
  name: 'urun-ekle',
  description: 'Markete ürün ekler',
  usage: '.urun-ekle <fiyat> <ad> [açıklama] [rol ID] [emoji]',
  category: 'shop',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const price = parseInt(args[0], 10);
    const name = args[1];
    if (!price || price <= 0 || !name) {
      return message.reply('Kullanım: `.urun-ekle <fiyat> <ad> [açıklama] [rol ID] [emoji]`');
    }

    const config = await getEconomyConfig(message.guildId!);
    await prisma.shopItem.create({
      data: {
        guildId: message.guildId!,
        name: name.slice(0, 60),
        price,
        description: args[2]?.slice(0, 200) || null,
        roleId: args[3] || null,
        emoji: args[4] || null,
        createdAt: new Date().toISOString()
      }
    });
    await message.reply(`✅ **${name}** ürünü **${price} ${config.currencyName}** fiyatla eklendi.`);
  }
};

export const urunSil = {
  name: 'urun-sil',
  description: 'Marketten ürün kaldırır',
  usage: '.urun-sil <ürün adı>',
  category: 'shop',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const name = args.join(' ').toLocaleLowerCase('tr');
    if (!name) return message.reply('Bir ürün adı belirtmelisin.');
    const result = await prisma.shopItem.deleteMany({
      where: { guildId: message.guildId!, name: { contains: name } }
    });
    await message.reply(result.count ? `✅ ${result.count} ürün kaldırıldı.` : 'Ürün bulunamadı.');
  }
};
