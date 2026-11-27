/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, GuildMember, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';
import { logEmbed, sendLog } from '../utils/log-router';

async function getConfig(guildId: string) {
  let cfg = await (prisma as any).accountGuardConfig.findUnique({ where: { guildId } }).catch(() => null);
  if (!cfg) cfg = await (prisma as any).accountGuardConfig.create({ data: { guildId, enabled: false, minAgeDays: 7, action: 'kick', updatedAt: new Date().toISOString() } }).catch(() => null);
  return cfg as any;
}

async function saveConfig(guildId: string, data: any) {
  return (prisma as any).accountGuardConfig.upsert({
    where: { guildId },
    update: { ...data, updatedAt: new Date().toISOString() },
    create: { guildId, enabled: false, minAgeDays: 7, action: 'kick', ...data, updatedAt: new Date().toISOString() }
  });
}

export const hesapKoruma = {
  name: 'hesap-koruma',
  description: 'Yeni/açık hesap korumasını yapılandırır',
  usage: '.hesap-koruma <durum|aç|kapat|yaş <gün>|eylem <kick|ban|log>|log #kanal>',
  category: 'guard',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const sub = (args[0] || 'durum').toLocaleLowerCase('tr');
    const cfg = await getConfig(guildId);

    if (sub === 'durum') {
      const embed = new EmbedBuilder()
        .setTitle('🛡️ Hesap Koruma Ayarları')
        .addFields(
          { name: 'Durum', value: cfg?.enabled ? 'Açık' : 'Kapalı', inline: true },
          { name: 'Minimum Hesap Yaşı', value: `${cfg?.minAgeDays ?? 7} gün`, inline: true },
          { name: 'Eylem', value: String(cfg?.action || 'kick'), inline: true },
          { name: 'Log Kanalı', value: cfg?.logChannelId ? `<#${cfg.logChannelId}>` : 'Yok', inline: true }
        )
        .setColor(0xE67E22);
      return message.reply({ embeds: [embed] });
    }

    if (sub === 'aç' || sub === 'ac') {
      await saveConfig(guildId, { enabled: true });
      return message.reply('✅ Hesap koruma sistemi açıldı.');
    }
    if (sub === 'kapat') {
      await saveConfig(guildId, { enabled: false });
      return message.reply('✅ Hesap koruma sistemi kapatıldı.');
    }
    if (sub === 'yaş' || sub === 'yas' || sub === 'gun' || sub === 'gün') {
      const days = parseInt(args[1]);
      if (isNaN(days) || days < 0 || days > 3650) return message.reply('Geçerli bir gün sayısı belirtmelisin (0-3650).');
      await saveConfig(guildId, { minAgeDays: days });
      return message.reply(`✅ Minimum hesap yaşı **${days} gün** olarak ayarlandı.`);
    }
    if (sub === 'eylem' || sub === 'aksiyon') {
      const action = (args[1] || '').toLocaleLowerCase('tr');
      if (!['kick', 'ban', 'log'].includes(action)) return message.reply('Eylem: `kick`, `ban` veya `log` olabilir.');
      await saveConfig(guildId, { action });
      return message.reply(`✅ Hesap koruma eylemi **${action}** olarak ayarlandı.`);
    }
    if (sub === 'log') {
      const off = ['kapat', 'off', 'yok', 'sıfırla', 'sifirla'].includes((args[1] || '').toLocaleLowerCase('tr'));
      const ch = message.mentions.channels.first();
      const id = off ? null : (ch?.id || (args[1] && /^\d{15,20}$/.test(args[1]) ? args[1] : null));
      if (!off && !id) return message.reply('Kullanım: `.hesap-koruma log <#kanal|kapat>`');
      await saveConfig(guildId, { logChannelId: id });
      return message.reply(id ? `✅ Hesap koruma log kanalı <#${id}> olarak ayarlandı.` : '✅ Hesap koruma log kanalı kaldırıldı.');
    }

    return message.reply('Kullanım: `.hesap-koruma <durum|aç|kapat|yaş <gün>|eylem <kick|ban|log>|log <#kanal|kapat>>`');
  }
};

export const fakeHesap = {
  name: 'fake-hesap',
  description: 'Hesap koruma ayarlarını gösterir/düzenler (hesap-koruma ile aynıdır)',
  usage: '.fake-hesap <durum|aç|kapat|yaş <gün>|eylem <kick|ban|log>>',
  category: 'guard',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: hesapKoruma.execute
};

export function setupAccountGuard(client: Client) {
  client.on('guildMemberAdd', async (member: GuildMember) => {
    try {
      const cfg = await getConfig(member.guild.id);
      if (!cfg?.enabled) return;
      if (member.user.bot) return;

      const minDays = Math.max(0, cfg.minAgeDays ?? 7);
      const ageMs = Date.now() - member.user.createdTimestamp;
      const ageDays = ageMs / (24 * 60 * 60 * 1000);
      if (ageDays >= minDays) return;

      const action = (cfg.action || 'kick') as string;
      const reason = `Hesap koruma: hesap yaşı ${ageDays.toFixed(1)} gün (minimum ${minDays} gün)`;
      let actionText = 'Kayıt altına alındı (log)';

      if (action === 'kick') {
        await member.kick(reason).then(() => { actionText = 'Sunucudan atıldı'; }).catch(() => { actionText = 'Atılamadı (yetki yetersiz)'; });
      } else if (action === 'ban') {
        await member.ban({ reason }).then(() => { actionText = 'Yasaklandı'; }).catch(() => { actionText = 'Yasaklanamadı (yetki yetersiz)'; });
      }

      await sendLog(member.guild, member.guild.id, 'security', logEmbed({
        title: 'Hesap Koruma Tetiklendi',
        description: `${member.user.tag} (${member.id}) sunucuya katıldı.`,
        fields: [
          { name: 'Hesap Yaşı', value: `${ageDays.toFixed(1)} gün`, inline: true },
          { name: 'Minimum', value: `${minDays} gün`, inline: true },
          { name: 'Eylem', value: actionText, inline: true }
        ],
        avatar: member.user.displayAvatarURL?.({ size: 128 })
      }, 'security'));
    } catch (e) {
      console.error('Hesap koruma hatası:', e);
    }
  });
}
