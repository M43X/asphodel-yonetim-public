/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';
import { logPunishment } from '../../utils/log-router';

export const warn = {
  name: 'warn',
  description: 'Kullanıcıyı uyarır',
  usage: '.warn @kullanıcı [sebep]',
  category: 'moderation',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    if (!target) return message.reply('Bir kullanıcı belirtmelisin.');

    const reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';

    try {
      await prisma.warning.create({
        data: {
          guildId: message.guildId!,
          userId: target.id,
          userName: target.user.tag,
          moderatorId: message.author.id,
          moderator: message.author.tag,
          reason,
        }
      });

      await logCommand(message, 'warn', [target.user.tag, reason], true);

      await logPunishment(message.guild!, message.guildId!, {
        action: 'Uyarı Verildi',
        userId: target.id,
        userName: target.user.tag,
        moderator: message.author.tag,
        reason
      });

      // Uyarı limiti / otomatik eylem
      let extra = '';
      try {
        const cfg = await (prisma as any).warnConfig.findUnique({ where: { guildId: message.guildId! } }).catch(() => null);
        if (cfg && cfg.enabled !== false && cfg.action && cfg.action !== 'none') {
          const count = await prisma.warning.count({ where: { guildId: message.guildId!, userId: target.id } });
          const limit = Math.max(1, cfg.limit || 3);
          if (count >= limit) {
            const action = cfg.action as string;
            if (action === 'mute') {
              const mins = Math.max(1, Math.min(cfg.muteMinutes || 60, 40320));
              await target.timeout(mins * 60 * 1000, `Uyarı limiti (${count}/${limit})`).catch(() => {});
              extra = `\n⚡ Uyarı limiti doldu (${count}/${limit}). Kullanıcı **${mins} dakika** susturuldu.`;
              await prisma.case.create({ data: { guildId: message.guildId!, userId: target.id, userName: target.user.tag, moderatorId: message.client.user?.id || 'system', moderator: 'Sistem', action: 'mute', reason: `Uyarı limiti (${count}/${limit})`, duration: `${mins} dakika` } as any }).catch(() => {});
            } else if (action === 'kick') {
              await target.kick(`Uyarı limiti (${count}/${limit})`).catch(() => {});
              extra = `\n⚡ Uyarı limiti doldu (${count}/${limit}). Kullanıcı sunucudan atıldı.`;
              await prisma.case.create({ data: { guildId: message.guildId!, userId: target.id, userName: target.user.tag, moderatorId: message.client.user?.id || 'system', moderator: 'Sistem', action: 'kick', reason: `Uyarı limiti (${count}/${limit})` } as any }).catch(() => {});
            } else if (action === 'ban') {
              await target.ban({ reason: `Uyarı limiti (${count}/${limit})` }).catch(() => {});
              extra = `\n⚡ Uyarı limiti doldu (${count}/${limit}). Kullanıcı yasaklandı.`;
              await prisma.case.create({ data: { guildId: message.guildId!, userId: target.id, userName: target.user.tag, moderatorId: message.client.user?.id || 'system', moderator: 'Sistem', action: 'ban', reason: `Uyarı limiti (${count}/${limit})` } as any }).catch(() => {});
            }
            // Uyarıları sıfırla ki tekrar tetiklenmesin (isteğe bağlı davranış)
            await prisma.warning.deleteMany({ where: { guildId: message.guildId!, userId: target.id } }).catch(() => {});
            // Kick/ban olayları kendi kanallarına, timeout punish kanalına zaten loglanır; tekrar gönderilmez.
          }
        }
      } catch (e) {
        console.error('Warn config eylem hatası:', e);
      }

      await message.reply(`${target.user.tag} uyarıldı. Sebep: ${reason}${extra}`);
    } catch (error: any) {
      await message.reply('Uyarma sırasında hata oluştu.');
      await logCommand(message, 'warn', [target.user.tag, reason], false, error.message);
    }
  }
};
