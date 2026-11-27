/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { formatDuration } from '../../utils/helpers';

export const voicestats = {
  name: 'sesistatistik',
  description: 'Ses geçmişini ve toplam ses süreni gösterir',
  usage: '.sesistatistik [@kullanıcı]',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first() || message.member!;
    const guildId = message.guildId!;

    const [logs, level] = await Promise.all([
      prisma.voiceLog.findMany({
        where: { guildId, userId: target.id },
        orderBy: { joinedAt: 'desc' },
        take: 5
      }),
      prisma.userLevel.findUnique({
        where: { guildId_userId: { guildId, userId: target.id } }
      })
    ]);

    const lines = logs.map(l => {
      const start = Date.parse(l.joinedAt);
      const date = Number.isNaN(start) ? '-' : new Date(start).toLocaleString('tr-TR');
      return `\`${l.channelName || l.channelId}\` — ${date} — ${formatDuration(l.duration * 1000)}`;
    });

    const embed = new EmbedBuilder()
      .setTitle(`🎧 ${target.user.tag} - Ses İstatistikleri`)
      .addFields(
        { name: 'Toplam Ses Süresi', value: formatDuration((level?.voiceTime || 0) * 1000), inline: true },
        { name: 'Oturum Sayısı', value: String(logs.length), inline: true }
      )
      .setDescription(lines.length ? `**Son oturumlar**\n${lines.join('\n')}` : 'Henüz ses kaydı yok.')
      .setColor(0x9B59B6);

    await message.reply({ embeds: [embed] });
  }
};
