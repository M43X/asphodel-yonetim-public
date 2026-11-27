/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { applyUnregisteredNickname } from '../../features/register';
import { logCommand, getGuildLogChannel, resolveGuildMember } from '../../utils/helpers';

export const kayitsiz = {
  name: 'kayıtsız',
  description: 'Üyenin tüm rollerini alır ve kayıtsız rolünü verir',
  usage: '.kayıtsız <@üye|ID>',
  category: 'management',
  roleCategory: 'YT',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    if (args.length === 0) {
      return message.reply('Kullanım: `.kayıtsız <@üye|ID>`');
    }

    try {
      const cfg: any = await (prisma as any).registerConfig
        .findUnique({ where: { guildId: message.guildId! } })
        .catch(() => null);

      if (!cfg?.unregisteredRoleId) {
        return message.reply('Kayıtsız rolü ayarlı değil. Önce `.kayıt-sistemi kayıtsız @rol` ile ayarla.');
      }

      const target = await resolveGuildMember(message, args);
      if (!target) return message.reply('Üye bulunamadı. Geçerli bir etiket (@üye) veya ID girin.');

      if (target.id === message.guild!.members.me?.id) {
        return message.reply('Botun kendi rollerini değiştiremem.');
      }

      const unregisteredRole = message.guild!.roles.cache.get(cfg.unregisteredRoleId);
      if (!unregisteredRole) {
        return message.reply('Ayarlı kayıtsız rolü sunucuda bulunamadı.');
      }

      const notes: string[] = [];

      // @everyone dışındaki tüm rolleri kaldır
      for (const role of [...target.roles.cache.values()]) {
        if (role.id === message.guild!.id) continue;
        try {
          await target.roles.remove(role);
          notes.push(`${role.name} alındı`);
        } catch {
          notes.push(`${role.name} alınamadı (yetki/sıralama)`);
        }
      }

      try {
        await target.roles.add(unregisteredRole);
        notes.push('Kayıtsız rolü verildi');
      } catch {
        notes.push('Kayıtsız rolü verilemedi (yetki/sıralama)');
      }

      const nameChanged = await applyUnregisteredNickname(target, cfg);
      notes.push(nameChanged ? 'İsim kayıtsız formatına ayarlandı' : 'İsim değiştirilemedi (yetki/sıralama)');

      await logCommand(message, 'kayıtsız', [target.id], true);

      const logChannelId = cfg.logChannelId || await getGuildLogChannel(message.guildId!);
      if (logChannelId) {
        const logChannel = message.guild!.channels.cache.get(logChannelId);
        if (logChannel?.isTextBased()) {
          await (logChannel as any).send(
            `↩️ ${target.user.tag} (${target.id}) kayıtsız olarak ayarlandı. Yetkili: ${message.author.tag}${notes.length ? ` — ${notes.join(', ')}` : ''}`
          ).catch(() => {});
        }
      }

      return message.reply(`✅ ${target.user.tag} kayıtsız olarak ayarlandı. (${notes.join(', ')})`);
    } catch (error: any) {
      await message.reply(`İşlem sırasında hata oluştu: ${error?.message || 'Bilinmeyen hata'}`).catch(() => {});
      await logCommand(message, 'kayıtsız', args, false, error?.message).catch(() => {});
    }
  }
};
