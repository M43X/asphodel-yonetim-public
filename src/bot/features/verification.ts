/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, Interaction, TextChannel } from 'discord.js';
import { prisma } from '../../database/prisma';
import { sendToLogChannel } from '../utils/helpers';

async function getConfig(guildId: string) {
  let cfg = await (prisma as any).verificationConfig.findUnique({ where: { guildId } });
  if (!cfg) cfg = await (prisma as any).verificationConfig.create({ data: { guildId, updatedAt: new Date().toISOString() } });
  return cfg;
}

function buildPanel(cfg: any) {
  const embed = new EmbedBuilder()
    .setTitle(cfg.title || 'Doğrulama')
    .setDescription(cfg.description || 'Sunucuya erişmek için aşağıdaki butona basarak kendinizi doğrulayın.')
    .setColor(0x2ECC71);
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('verify_user')
      .setLabel(cfg.buttonLabel || 'Doğrula')
      .setStyle(ButtonStyle.Success)
      .setEmoji('✅')
  );
  return { embeds: [embed], components: [row] };
}

export function setupVerification(client: Client) {
  client.on('interactionCreate', async (interaction: Interaction) => {
    if (!interaction.isButton() || interaction.customId !== 'verify_user') return;
    try {
      if (!interaction.guildId) return;
      const cfg = await getConfig(interaction.guildId);
      if (!cfg?.enabled || !cfg.roleId) {
        await interaction.reply({ content: 'Doğrulama sistemi şu anda yapılandırılmamış.', ephemeral: true });
        return;
      }
      const member = await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
      if (!member) return;
      if (member.roles.cache.has(cfg.roleId)) {
        await interaction.reply({ content: 'Zaten doğrulanmışsın.', ephemeral: true });
        return;
      }
      const role = interaction.guild?.roles.cache.get(cfg.roleId);
      if (!role) {
        await interaction.reply({ content: 'Doğrulama rolü bulunamadı.', ephemeral: true });
        return;
      }
      const me = interaction.guild?.members.me;
      if (!me || me.roles.highest.position <= role.position) {
        await interaction.reply({ content: 'Rol verilemiyor (bot yetkisi yetersiz).', ephemeral: true });
        return;
      }
      await member.roles.add(role).catch(() => {});
      await interaction.reply({ content: '✅ Doğrulama başarılı, hoş geldin!', ephemeral: true });
      if (cfg.logChannelId) {
        await sendToLogChannel(interaction.guild, interaction.guildId, `✅ ${interaction.user.tag} doğrulandı ve <@&${cfg.roleId}> rolü verildi.`, { channelId: cfg.logChannelId }).catch(() => {});
      }
    } catch (e) {
      console.error('Doğrulama hatası:', e);
      const anyInt: any = interaction;
      if (!anyInt.replied && !anyInt.deferred) await anyInt.reply({ content: 'Bir hata oluştu.', ephemeral: true }).catch(() => {});
    }
  });
}

export const dogrulama = {
  name: 'doğrulama',
  description: 'Butonla doğrulama sistemi ayarları',
  usage: '.doğrulama <aç|kapat|kanal|rol|panel|durum|yazı|buton|log>',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageRoles'],
  execute: async (message: Message, args: string[]) => {
    if (!message.guildId) return;
    const sub = (args[0] || '').toLocaleLowerCase('tr');
    const cfg = await getConfig(message.guildId);

    if (sub === 'aç' || sub === 'ac' || sub === 'on') {
      await (prisma as any).verificationConfig.update({ where: { guildId: message.guildId }, data: { enabled: true, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Doğrulama sistemi açıldı.');
    }
    if (sub === 'kapat' || sub === 'off') {
      await (prisma as any).verificationConfig.update({ where: { guildId: message.guildId }, data: { enabled: false, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Doğrulama sistemi kapatıldı.');
    }
    if (sub === 'kanal' || sub === 'channel') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.reply('Kullanım: `.doğrulama kanal <#kanal>`');
      await (prisma as any).verificationConfig.update({ where: { guildId: message.guildId }, data: { channelId: ch.id, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Doğrulama kanalı ${ch} olarak ayarlandı.`);
    }
    if (sub === 'rol' || sub === 'role') {
      const role = message.mentions.roles.first() || (args[1] ? message.guild?.roles.cache.get(args[1]) : null);
      if (!role) return message.reply('Kullanım: `.doğrulama rol <@rol|rolID>`');
      await (prisma as any).verificationConfig.update({ where: { guildId: message.guildId }, data: { roleId: role.id, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Doğrulama rolü **${role.name}** olarak ayarlandı.`);
    }
    if (sub === 'log') {
      const ch = message.mentions.channels.first();
      await (prisma as any).verificationConfig.update({ where: { guildId: message.guildId }, data: { logChannelId: ch ? ch.id : null, updatedAt: new Date().toISOString() } });
      return message.reply(ch ? `✅ Doğrulama log kanalı ${ch} olarak ayarlandı.` : '✅ Doğrulama log kanalı kaldırıldı.');
    }
    if (sub === 'yazı' || sub === 'yazi' || sub === 'mesaj' || sub === 'başlık' || sub === 'baslik') {
      const text = args.slice(1).join(' ').trim();
      if (!text) return message.reply('Kullanım: `.doğrulama yazı <açıklama metni>` veya `.doğrulama başlık <başlık>`');
      const data: any = { updatedAt: new Date().toISOString() };
      if (sub === 'başlık' || sub === 'baslik') data.title = text.slice(0, 200); else data.description = text.slice(0, 1500);
      await (prisma as any).verificationConfig.update({ where: { guildId: message.guildId }, data });
      return message.reply('✅ Doğrulama metni güncellendi.');
    }
    if (sub === 'buton' || sub === 'button') {
      const text = args.slice(1).join(' ').trim();
      if (!text) return message.reply('Kullanım: `.doğrulama buton <etiket>`');
      await (prisma as any).verificationConfig.update({ where: { guildId: message.guildId }, data: { buttonLabel: text.slice(0, 80), updatedAt: new Date().toISOString() } });
      return message.reply('✅ Buton etiketi güncellendi.');
    }
    if (sub === 'panel') {
      const ch = (message.mentions.channels.first() as TextChannel) || (message.channel as TextChannel);
      if (!cfg.roleId) return message.reply('Önce doğrulama rolünü ayarlayın: `.doğrulama rol @rol`');
      const latest = await getConfig(message.guildId);
      const sent = await ch.send(buildPanel(latest)).catch(() => null);
      if (!sent) return message.reply('Panel gönderilemedi.');
      await (prisma as any).verificationConfig.update({ where: { guildId: message.guildId }, data: { channelId: ch.id, messageId: sent.id, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Doğrulama paneli ${ch} kanalına gönderildi.`);
    }
    if (sub === 'durum' || !sub) {
      return message.reply(
        `**Doğrulama Durumu**\n` +
        `• Durum: ${cfg.enabled ? 'Açık' : 'Kapalı'}\n` +
        `• Kanal: ${cfg.channelId ? `<#${cfg.channelId}>` : 'Yok'}\n` +
        `• Rol: ${cfg.roleId ? `<@&${cfg.roleId}>` : 'Yok'}\n` +
        `• Panel Mesajı: ${cfg.messageId ? `\`${cfg.messageId}\`` : 'Yok'}\n` +
        `• Log: ${cfg.logChannelId ? `<#${cfg.logChannelId}>` : 'Yok'}`
      );
    }
    return message.reply('Kullanım: `.doğrulama <aç|kapat|kanal #kanal|rol @rol|panel|yazı ...|başlık ...|buton ...|log #kanal|durum>`');
  }
};
