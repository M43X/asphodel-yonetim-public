/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, Interaction } from 'discord.js';
import { prisma } from '../../database/prisma';

function parseDuration(value: string): number | null {
  const match = value.match(/^(\d+)(s|sn|m|dk|h|sa|g)$/i);
  if (!match) return null;
  const n = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  const map: Record<string, number> = { s: 1000, sn: 1000, m: 60000, dk: 60000, h: 3600000, sa: 3600000, g: 86400000 };
  return n * (map[unit] || 0);
}

function pollEmbed(poll: any, ended = false) {
  let options: string[] = [];
  let votes: Record<string, number> = {};
  try { options = JSON.parse(poll.options || '[]'); } catch {}
  try { votes = JSON.parse(poll.votes || '{}'); } catch {}

  const totalVotes = Object.values(votes).reduce((a, b) => a + b, 0);
  const lines = options.map((opt, i) => {
    const count = votes[String(i)] || 0;
    const pct = totalVotes ? Math.round((count / totalVotes) * 100) : 0;
    const barLen = Math.round(pct / 10);
    const bar = '█'.repeat(barLen) + '░'.repeat(10 - barLen);
    return `**${i + 1}.** ${opt} — ${bar} ${pct}% (${count})`;
  });

  const endMs = Date.parse(poll.endAt);
  const timestamp = Number.isNaN(endMs) ? 'bilinmiyor' : `<t:${Math.floor(endMs / 1000)}:R>`;

  return new EmbedBuilder()
    .setTitle(`📊 ${poll.question}`)
    .setDescription(lines.join('\n') + `\n\n🗳️ Toplam oy: **${totalVotes}**\nBitiş: ${timestamp}${ended ? '\n\n✅ **Oylama sona erdi**' : ''}`)
    .setColor(ended ? 0x95A5A6 : 0x3498DB)
    .setFooter({ text: `Anket ID: ${poll.id} · Başlatan: ${poll.createdBy}` });
}

function pollRow(options: string[], ended = false) {
  if (ended || options.length === 0) return [];
  const row = new ActionRowBuilder<ButtonBuilder>();
  options.slice(0, 5).forEach((opt, i) => {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`poll_vote:${i}`)
        .setLabel(`${i + 1}. ${opt.slice(0, 30)}`)
        .setStyle(i === 0 ? ButtonStyle.Primary : ButtonStyle.Secondary)
    );
  });
  return [row];
}

export const oylama = {
  name: 'oylama',
  description: 'Anket oluşturur (en fazla 5 seçenek)',
  usage: '.oylama <süre> <soru> | <seçenek1> | <seçenek2> ...',
  category: 'polls',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const raw = args.join(' ');
    const parts = raw.split('|').map(p => p.trim()).filter(Boolean);
    if (parts.length < 3) {
      return message.reply('Kullanım: `.oylama 5dk Soru mu? | Evet | Hayır`');
    }
    const duration = parseDuration(parts[0].split(' ')[0]);
    if (!duration || duration < 10000) return message.reply('Geçerli bir süre belirt (örn: `5dk`, `1sa`).');

    const question = parts[0].split(' ').slice(1).join(' ') || 'Anket';
    const options = parts.slice(1).slice(0, 5);
    const endAt = new Date(Date.now() + duration).toISOString();

    const draft = {
      guildId: message.guildId!, channelId: message.channelId, messageId: '',
      question, options: JSON.stringify(options), votes: '{}', endAt, ended: false,
      createdBy: message.author.tag, createdAt: new Date().toISOString()
    };
    const sent = await (message.channel as any).send({ embeds: [pollEmbed(draft)], components: pollRow(options) });
    await prisma.poll.create({ data: { ...draft, messageId: sent.id } });
    await message.reply('✅ Oylama başlatıldı.');
  }
};

export function setupPollScheduler(client: Client) {
  const tick = async () => {
    try {
      const active = await prisma.poll.findMany({ where: { ended: false } });
      for (const poll of active) {
        if (Number.isNaN(Date.parse(poll.endAt)) || Date.parse(poll.endAt) > Date.now()) continue;
        await prisma.poll.update({ where: { id: poll.id }, data: { ended: true } });
        const guild = await client.guilds.fetch(poll.guildId).catch(() => null);
        const channel = guild ? await guild.channels.fetch(poll.channelId).catch(() => null) : null;
        if (channel?.isTextBased()) {
          const msg = await (channel as any).messages.fetch(poll.messageId).catch(() => null);
          if (msg) await msg.edit({ embeds: [pollEmbed(poll, true)], components: [] }).catch(() => {});
          await (channel as any).send(`📊 **${poll.question}** oylaması sona erdi. Sonuçlar yukarıda.`).catch(() => {});
        }
      }
    } catch (e) {
      console.error('Oylama zamanlayıcı hatası:', e);
    }
  };
  tick();
  setInterval(tick, 10_000).unref();
}

export function setupPollInteractions(client: Client) {
  client.on('interactionCreate', async (interaction: Interaction) => {
    if (!interaction.isButton() || !interaction.customId.startsWith('poll_vote:')) return;
    try {
      const idx = interaction.customId.split(':')[1];
      const poll = await prisma.poll.findFirst({
        where: { guildId: interaction.guildId!, channelId: interaction.channelId, messageId: interaction.message.id, ended: false }
      });
      if (!poll) {
        await interaction.reply({ content: 'Bu oylama sona erdi.', ephemeral: true });
        return;
      }
      let votes: Record<string, number> = {};
      try { votes = JSON.parse(poll.votes || '{}'); } catch {}
      votes[interaction.user.id] = parseInt(idx, 10);
      await prisma.poll.update({ where: { id: poll.id }, data: { votes: JSON.stringify(votes) } });
      await interaction.reply({ content: `🗳️ Oyunuz kaydedildi: **${idx + 1}. seçenek**`, ephemeral: true });

      const guild = await client.guilds.fetch(poll.guildId).catch(() => null);
      const channel = guild ? await guild.channels.fetch(poll.channelId).catch(() => null) : null;
      if (channel?.isTextBased()) {
        const msg = await (channel as any).messages.fetch(poll.messageId).catch(() => null);
        let options: string[] = [];
        try { options = JSON.parse(poll.options || '[]'); } catch {}
        if (msg) await msg.edit({ embeds: [pollEmbed({ ...poll, votes: JSON.stringify(votes) })], components: pollRow(options) }).catch(() => {});
      }
    } catch (e) {
      console.error('Oy etkileşim hatası:', e);
      const anyInt: any = interaction;
      if (!anyInt.replied) await anyInt.reply({ content: 'Bir hata oluştu.', ephemeral: true }).catch(() => {});
    }
  });
}
