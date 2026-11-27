/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const referanslar = {
  name: 'referanslar',
  description: 'Referans istatistiklerini gösterir',
  usage: '.referanslar [@kullanıcı]',
  category: 'management',
  roleCategory: 'YT',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    let userId: string | undefined;

    if (target) {
      userId = target.id;
    } else if (args[0]) {
      userId = args[0];
    }

    try {
      if (userId) {
        const member = await prisma.member.findFirst({
          where: {
            guildId: message.guildId!,
            userId
          }
        });

        if (!member) {
          return message.reply('Bu kullanıcı kayıtlı değil.');
        }

        const referrals = await prisma.referral.count({
          where: { guildId: message.guildId!, referrerId: userId }
        });

        const embed = new EmbedBuilder()
          .setTitle(`${member.userName} Referans Bilgileri`)
          .addFields(
            { name: 'Referans Kodu', value: member.referralCode || 'Yok', inline: true },
            { name: 'Davet Sayısı', value: referrals.toString(), inline: true },
            { name: 'Kayıt Tarihi', value: member.registeredAt || 'Bilinmiyor', inline: true }
          )
          .setColor(0x5865F2)
          .setTimestamp();

        await message.reply({ embeds: [embed] });
      } else {
        const topReferrers = await prisma.referral.groupBy({
          by: ['referrerId'],
          where: { guildId: message.guildId! },
          _count: { referrerId: true },
          orderBy: { _count: { referrerId: 'desc' } },
          take: 10
        });

        if (topReferrers.length === 0) {
          return message.reply('Henüz referans bulunmuyor.');
        }

        let description = '';
        for (let i = 0; i < topReferrers.length; i++) {
          const ref = topReferrers[i];
          const member = await prisma.member.findFirst({
            where: {
              guildId: message.guildId!,
              userId: ref.referrerId
            }
          });
          description += `${i + 1}. ${member?.userName || ref.referrerId} - ${ref._count.referrerId} davet\n`;
        }

        const embed = new EmbedBuilder()
          .setTitle('En Çok Referans Yapanlar')
          .setDescription(description)
          .setColor(0x5865F2)
          .setTimestamp();

        await message.reply({ embeds: [embed] });
      }

      await logCommand(message, 'referanslar', [userId || 'top'], true);
    } catch (error: any) {
      await message.reply('Referans bilgileri alınırken hata oluştu.');
      await logCommand(message, 'referanslar', [userId || 'top'], false, error.message);
    }
  }
};
