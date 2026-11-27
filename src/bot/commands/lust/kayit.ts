/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, GuildMember } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { buildRegisterPanel } from '../../features/register';
import { logCommand, resolveGuildMember } from '../../utils/helpers';

export const kayit = {
  name: 'kayıt',
  description: 'Butonlu (Rimuru tarzı) kayıt paneli gönderir',
  usage: '.kayıt [@üye]',
  category: 'management',
  roleCategory: 'YT',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    try {
      const cfg: any = await (prisma as any).registerConfig
        .findUnique({ where: { guildId: message.guildId! } })
        .catch(() => null);

      if (!cfg?.enabled) {
        return message.reply('❌ Kayıt sistemi kapalı. Önce `.kayıt-sistemi aç` ile açın.');
      }
      if (!cfg?.maleRoleId || !cfg?.femaleRoleId) {
        return message.reply('❌ Erkek/kız rolleri ayarlı değil. Önce `.kayıt-sistemi erkek @rol` ve `.kayıt-sistemi kız @rol` ile ayarlayın.');
      }

      const target = await resolveGuildMember(message, args) || (message.member as GuildMember | null);
      if (!target) return message.reply('Hedef üye bulunamadı.');

      // Manuel kayıt yok — aynı Rimuru paneli, butonlar hedef üyeye bağlı
      await message.reply(buildRegisterPanel(target, cfg));
      await logCommand(message, 'kayıt', [target.id], true);
    } catch (error: any) {
      await message.reply(`Panel gönderilemedi: ${error?.message || 'Bilinmeyen hata'}`).catch(() => {});
      await logCommand(message, 'kayıt', args, false, error?.message).catch(() => {});
    }
  }
};
