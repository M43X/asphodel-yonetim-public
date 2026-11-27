/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const uyeler = {
  name: 'üyeler',
  description: 'Sunucudaki tüm üyeleri listeler',
  usage: '.üyeler [sayfa]',
  category: 'management',
  roleCategory: 'YT',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const page = parseInt(args[0]) || 1;
    const perPage = 10;
    const gid = message.guildId!;

    try {
      // Canlı kaynak: gateway üzerinden tüm sunucu üyeleri.
      const live: any = await message.guild!.members.fetch().catch(() => null);
      const skip = (page - 1) * perPage;

      let total: number;
      let list: Array<{ userId: string; userName: string; isBot: boolean }>;

      if (live && live.size > 0) {
        total = live.size;
        const allMembers: any[] = Array.from(live.values()) as any[];
        list = allMembers
          .sort((a: any, b: any) => (b.joinedTimestamp || 0) - (a.joinedTimestamp || 0))
          .slice(skip, skip + perPage)
          .map((m: any) => ({ userId: m.id, userName: m.user.tag, isBot: m.user.bot }));
      } else {
        // Gateway erişilemezse senkron tablosundan göster.
        total = await (prisma as any).guildMember.count({ where: { guildId: gid } });
        list = await (prisma as any).guildMember.findMany({
          where: { guildId: gid },
          skip,
          take: perPage,
          orderBy: { joinedAt: 'desc' }
        });
      }

      const registered = await prisma.member.findMany({
        where: { guildId: gid },
        select: { userId: true, registeredBy: true }
      });
      const regMap = new Map(registered.map((m) => [m.userId, m.registeredBy]));

      if (list.length === 0) {
        return message.reply('Sunucuda gösterilecek üye bulunamadı.');
      }

      const description = list.map((m, i) => {
        const registeredBy = regMap.get(m.userId);
        const state = registeredBy
          ? `kayıtlı (<@${registeredBy}>)`
          : regMap.has(m.userId) ? 'kayıtlı' : 'kayıtsız';
        return `${skip + i + 1}. ${m.userName}${m.isBot ? ' [BOT]' : ''} — ${state}`;
      }).join('\n');

      const pageCount = Math.max(1, Math.ceil(total / perPage));
      const embed = new EmbedBuilder()
        .setTitle('Sunucu Üyeleri')
        .setDescription(description)
        .setFooter({ text: `Toplam: ${total} | Kayıtlı: ${registered.length} | Sayfa: ${page}/${pageCount}` })
        .setColor(0x5865F2)
        .setTimestamp();

      await message.reply({ embeds: [embed] });
      await logCommand(message, 'üyeler', [`sayfa:${page}`], true);
    } catch (error: any) {
      await message.reply('Üyeler listelenirken hata oluştu.');
      await logCommand(message, 'üyeler', [`sayfa:${page}`], false, error.message);
    }
  }
};
