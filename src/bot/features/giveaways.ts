/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, Interaction, TextChannel } from 'discord.js';
import { prisma } from '../../database/prisma';

function parseDuration(value: string): number | null {
  const match = value.match(/^(\d+)(s|d|h|m|sn|dk|sa|g)$/i);
  if (!match) return null;
  const n = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  const multiplier: Record<string, number> = { s: 1000, sn: 1000, d: 1000, m: 60000, dk: 60000, h: 3600000, sa: 3600000, g: 86400000 };
  return n * (multiplier[unit] || 0);
}

function giveawayEmbed(g: any, ended = false) {
  const endMs = Date.parse(g.endAt);
  const timestamp = Number.isNaN(endMs) ? 'bilinmiyor' : `<t:${Math.floor(endMs / 1000)}:R>`;
  let participants: string[] = [];
  try { participants = JSON.parse(g.participants || '[]'); } catch {}

  return new EmbedBuilder()
    .setTitle('🎉 ÇEKİLİŞ')
    .setDescription(`**Ödül:** ${g.prize}\n\nKazanan sayısı: **${g.winnerCount}**\nBitiş: ${timestamp}\nKatılımcı: **${participants.length}**\n\nKatılmak için aşağıdaki butona bas!`)
    .setColor(ended ? 0x95A5A6 : 0xE91E63)
    .setFooter({ text: `Çekiliş ID: ${g.id} · Başlatan: ${g.createdBy}` });
}

function giveawayRow(ended = false) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('giveaway_join')
      .setLabel(ended ? 'Çekiliş Bitti' : 'Katıl 🎉')
      .setEmoji('🎁')
      .setStyle(ended ? ButtonStyle.Secondary : ButtonStyle.Primary)
      .setDisabled(ended)
  );
}

export const cekilis = {
  name: 'çekiliş',
  description: 'Çekiliş başlatır (örn: .çekiliş 10m 1 Nitro)',
  usage: '.çekiliş <süre: 1m/1h/1g> <kazanan sayısı> <ödül>',
  category: 'giveaways',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const duration = parseDuration(args[0] || '');
    const winnerCount = parseInt(args[1], 10);
    const prize = args.slice(2).join(' ');

    if (!duration || duration < 10000) return message.reply('Geçerli bir süre belirt (örn: `1m`, `30dk`, `2sa`, `1g`).');
    if (!winnerCount || winnerCount < 1) return message.reply('Kazanan sayısını belirtmelisin.');
    if (!prize) return message.reply('Bir ödül belirtmelisin.');

    const endAt = new Date(Date.now() + duration).toISOString();
    const draft = {
      guildId: message.guildId!, channelId: message.channelId, messageId: '',
      prize, winnerCount, endAt, participants: '[]', ended: false,
      createdBy: message.author.tag, createdAt: new Date().toISOString()
    };
    const sent = await (message.channel as any).send({ embeds: [giveawayEmbed(draft)], components: [giveawayRow()] });

    await prisma.giveaway.create({
      data: { ...draft, messageId: sent.id }
    });
    await message.reply(`✅ Çekiliş başlatıldı. ID: \`${(await prisma.giveaway.findFirst({ where: { messageId: sent.id } }))?.id}\``);
  }
};

export const reroll = {
  name: 'reroll',
  description: 'Tamamlanmış çekilişi yeniden çeker',
  usage: '.reroll <çekiliş ID>',
  category: 'giveaways',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const giveaway = await prisma.giveaway.findFirst({
      where: {
        OR: [
          { id: { contains: args[0] || '' } },
          { messageId: args[0] || '' }
        ],
        guildId: message.guildId!,
        ended: true
      }
    });
    if (!giveaway) return message.reply('Tamamlanmış bir çekiliş bulunamadı.');

    await finishGiveaway(giveaway, message.client as Client);
    await message.reply('🔁 Çekiliş yeniden çekildi.');
  }
};

export async function finishGiveaway(giveaway: any, client: Client) {
  let participants: string[] = [];
  try { participants = JSON.parse(giveaway.participants || '[]'); } catch {}
  const winners: string[] = [];
  const pool = [...participants];

  for (let i = 0; i < giveaway.winnerCount && pool.length; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    winners.push(pool.splice(idx, 1)[0]);
  }

  await prisma.giveaway.update({
    where: { id: giveaway.id },
    data: { ended: true, winners: JSON.stringify(winners) }
  });

  const guild = await client.guilds.fetch(giveaway.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(giveaway.channelId).catch(() => null) : null;
  if (channel?.isTextBased()) {
    const msg = await (channel as TextChannel).messages.fetch(giveaway.messageId).catch(() => null);
    const embed = giveawayEmbed(giveaway, true);
    if (winners.length) {
      embed.setDescription(`**Ödül:** ${giveaway.prize}\n\n🎉 **Kazananlar:** ${winners.map(id => `<@${id}>`).join(', ')}\n\nÇekiliş sona erdi.`);
      embed.setColor(0x2ECC71);
    } else {
      embed.setDescription(`**Ödül:** ${giveaway.prize}\n\n😢 Katılımcı olmadığı için kazanan yok.`);
    }
    if (msg) await msg.edit({ embeds: [embed], components: [giveawayRow(true)] }).catch(() => {});
    if (winners.length) await (channel as any).send(`🎉 Tebrikler ${winners.map(id => `<@${id}>`).join(', ')}! **${giveaway.prize}** kazandınız!`).catch(() => {});
  }
}

export function setupGiveawayScheduler(client: Client) {
  const tick = async () => {
    try {
      const now = Date.now();
      const ended = await prisma.giveaway.findMany({ where: { ended: false } });
      for (const g of ended) {
        if (!Number.isNaN(Date.parse(g.endAt)) && Date.parse(g.endAt) <= now) {
          await finishGiveaway(g, client);
        }
      }
    } catch (e) {
      console.error('Çekiliş zamanlayıcı hatası:', e);
    }
  };
  tick();
  setInterval(tick, 10_000).unref();
}

export function setupGiveawayInteractions(client: Client) {
  client.on('interactionCreate', async (interaction: Interaction) => {
    if (!interaction.isButton() || interaction.customId !== 'giveaway_join') return;
    try {
      const giveaway = await prisma.giveaway.findFirst({
        where: { guildId: interaction.guildId!, channelId: interaction.channelId, ended: false },
        orderBy: { createdAt: 'desc' }
      });
      if (!giveaway) {
        await interaction.reply({ content: 'Aktif bir çekiliş bulunamadı.', ephemeral: true });
        return;
      }
      let participants: string[] = [];
      try { participants = JSON.parse(giveaway.participants || '[]'); } catch {}

      if (participants.includes(interaction.user.id)) {
        await interaction.reply({ content: '🎫 Zaten çekilişe katıldın.', ephemeral: true });
        return;
      }
      participants.push(interaction.user.id);
      await prisma.giveaway.update({
        where: { id: giveaway.id },
        data: { participants: JSON.stringify(participants) }
      });
      await interaction.reply({ content: '🎉 Çekilişe katıldın! Kazanmak için şansını dene.', ephemeral: true });

      // Katılımcı sayısını güncelle
      const guild = await client.guilds.fetch(giveaway.guildId).catch(() => null);
      const channel = guild ? await guild.channels.fetch(giveaway.channelId).catch(() => null) : null;
      if (channel?.isTextBased()) {
        const msg = await (channel as any).messages.fetch(giveaway.messageId).catch(() => null);
        if (msg) await msg.edit({ embeds: [giveawayEmbed({ ...giveaway, participants: JSON.stringify(participants) })], components: [giveawayRow()] }).catch(() => {});
      }
    } catch (e) {
      console.error('Çekiliş katılım hatası:', e);
      const anyInt: any = interaction;
      if (!anyInt.replied) await anyInt.reply({ content: 'Bir hata oluştu.', ephemeral: true }).catch(() => {});
    }
  });
}
