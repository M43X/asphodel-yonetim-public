/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const istatistik = {
  name: 'istatistik',
  description: 'Sunucu istatistiklerini gösterir',
  usage: '.istatistik',
  category: 'management',
  roleCategory: 'YT',
  permissions: [],
  execute: async (message: Message) => {
    try {
      const [members, syncedMembers, warnings, cases, channels, roles, referrals] = await Promise.all([
        prisma.member.count({ where: { guildId: message.guildId! } }),
        (prisma as any).guildMember.count({ where: { guildId: message.guildId! } }),
        prisma.warning.count({ where: { guildId: message.guildId!, active: true } }),
        prisma.case.count({ where: { guildId: message.guildId! } }),
        prisma.guild.findUnique({ where: { guildId: message.guildId! } }),
        prisma.botRole.count({ where: { guildId: message.guildId! } }),
        prisma.referral.count({ where: { guildId: message.guildId! } })
      ]);

      const guild = message.guild!;
      const embed = new EmbedBuilder()
        .setTitle(`${guild.name} İstatistikleri`)
        .addFields(
          { name: 'Sunucu Üyeleri', value: String(guild.memberCount || syncedMembers), inline: true },
          { name: 'Kayıtlı Üyeler', value: members.toString(), inline: true },
          { name: 'Aktif Uyarılar', value: warnings.toString(), inline: true },
          { name: 'Toplam İşlemler', value: cases.toString(), inline: true },
          { name: 'Kanal Sayısı', value: guild.channels.cache.size.toString(), inline: true },
          { name: 'Rol Sayısı', value: roles.toString(), inline: true },
          { name: 'Referanslar', value: referrals.toString(), inline: true }
        )
        .setColor(0x5865F2)
        .setTimestamp();

      await message.reply({ embeds: [embed] });
      await logCommand(message, 'istatistik', [], true);
    } catch (error: any) {
      await message.reply('İstatistikler alınırken hata oluştu.');
      await logCommand(message, 'istatistik', [], false, error.message);
    }
  }
};
