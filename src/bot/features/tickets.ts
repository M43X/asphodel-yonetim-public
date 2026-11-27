/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import {
  Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ChannelType, PermissionFlagsBits, Interaction, TextChannel, CategoryChannel,
  AttachmentBuilder, Collection
} from 'discord.js';
import { prisma } from '../../database/prisma';
import { logEmbed, sendLog } from '../utils/log-router';

async function getConfig(guildId: string) {
  let config = await prisma.ticketConfig.findUnique({ where: { guildId } });
  if (!config) config = await prisma.ticketConfig.create({ data: { guildId } });
  return config;
}

function panelEmbed(config: any) {
  return new EmbedBuilder()
    .setTitle(`🎫 ${config.panelTitle}`)
    .setDescription(config.panelDesc)
    .setColor(0x5865F2)
    .addFields(
      { name: 'Nasıl çalışır?', value: 'Butona basınca sana özel bir metin kanalı açılır. Sorununu yaz, yetkililer yanıtlasın.', inline: false },
      { name: 'Kapatma', value: 'İşin bitince `.ticket-kapat` yaz veya kanalındaki butonu kullan. Kapatıldığında transcript log kanalına kaydedilir.', inline: false }
    );
}

function panelRow(disabled = false) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_create')
      .setLabel('Destek Talebi Aç')
      .setEmoji('🎫')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled)
  );
}

function sanitizeFileName(input: string): string {
  return (input || 'ticket').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').slice(0, 60) || 'ticket';
}

async function fetchAllMessages(channel: TextChannel, maxMessages = 500): Promise<any[]> {
  const all: any[] = [];
  let lastId: string | undefined;
  while (all.length < maxMessages) {
    const remaining = Math.min(100, maxMessages - all.length);
    const options: any = { limit: remaining };
    if (lastId) options.before = lastId;
    const batch: any = await channel.messages.fetch(options).catch(() => null);
    if (!batch) break;
    const values = typeof batch.values === 'function' ? Array.from(batch.values()) : [batch];
    if (values.length === 0) break;
    all.push(...values);
    lastId = values[values.length - 1]?.id;
    if (values.length < remaining) break;
  }
  // kronolojik sıraya çevir (eski -> yeni)
  return all.sort((a, b) => (a.createdTimestamp || 0) - (b.createdTimestamp || 0));
}

function formatTs(ts?: number): string {
  if (!ts) return '';
  try { return new Date(ts).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC'); } catch { return String(ts); }
}

async function generateTranscript(channel: TextChannel, ticket: any, closedBy: string): Promise<{ attachment: AttachmentBuilder; summary: string }> {
  const messages = await fetchAllMessages(channel, 500);
  const opener = ticket?.userName || ticket?.userId || 'Bilinmiyor';
  const openedAt = ticket?.createdAt || '';
  const closedAt = new Date().toISOString();
  const lines: string[] = [];
  lines.push('ASPHODEL Ticket Transcript');
  lines.push('='.repeat(32));
  lines.push(`Sunucu: ${channel.guild?.name || ''} (${channel.guildId})`);
  lines.push(`Kanal: #${channel.name} (${channel.id})`);
  if (ticket?.id) lines.push(`Ticket ID: ${ticket.id}`);
  lines.push(`Açan: ${opener}${ticket?.userId ? ` (${ticket.userId})` : ''}`);
  if (openedAt) lines.push(`Açılış: ${openedAt}`);
  lines.push(`Kapanış: ${closedAt}`);
  lines.push(`Kapatan: ${closedBy}`);
  lines.push(`Mesaj Sayısı: ${messages.length}`);
  lines.push('');
  lines.push('--- Mesajlar ---');

  for (const m of messages) {
    const time = formatTs(m.createdTimestamp);
    const author = m.author ? `${m.author.tag || m.author.username || m.author.id} (${m.author.id})` : 'Bilinmeyen';
    const content = (m.content || '').replace(/\r\n/g, '\n');
    lines.push(`[${time}] ${author}`);
    if (content) lines.push(content);
    if (m.attachments && m.attachments.size > 0) {
      for (const [, a] of m.attachments) {
        lines.push(`[Ek] ${a.name || 'dosya'}: ${a.url}`);
      }
    }
    if (m.embeds && m.embeds.length > 0) {
      lines.push(`[Embed] ${m.embeds.length} embed`);
      for (const e of m.embeds) {
        if (e.title) lines.push(`  Başlık: ${e.title}`);
        if (e.description) lines.push(`  Açıklama: ${String(e.description).slice(0, 500)}`);
        if (e.url) lines.push(`  URL: ${e.url}`);
      }
    }
    if (!content && (!m.attachments || m.attachments.size === 0) && (!m.embeds || m.embeds.length === 0)) {
      lines.push('(boş/etkileşim mesajı)');
    }
    lines.push('');
  }

  const text = lines.join('\n');
  const name = `transcript-${sanitizeFileName(channel.name)}-${Date.now()}.txt`;
  const attachment = new AttachmentBuilder(Buffer.from(text, 'utf8'), { name });
  const summary = `Mesaj: ${messages.length} · Açan: ${opener} · Kapatan: ${closedBy}`;
  return { attachment, summary };
}

export const ticketAyar = {
  name: 'ticket-ayar',
  description: 'Destek (ticket) sistemini kurar',
  usage: '.ticket-ayar <#panel-kanalı> [kategori ID] [@yetkili-rol]',
  category: 'tickets',
  roleCategory: 'YONETIM',
  permissions: ['ManageChannels'],
  execute: async (message: Message, args: string[]) => {
    const channel = message.mentions.channels.first() as TextChannel | undefined;
    if (!channel || !channel.isTextBased()) {
      return message.reply('Kullanım: `.ticket-ayar <#panel-kanalı> [kategori ID] [@yetkili-rol]`');
    }
    const categoryId = args.find(a => /^\d{15,20}$/.test(a)) || channel.parentId || null;
    const roleId = message.mentions.roles.first()?.id || null;

    const config = await getConfig(message.guildId!);
    const sent = await channel.send({ embeds: [panelEmbed(config)], components: [panelRow()] });

    await prisma.ticketConfig.update({
      where: { guildId: message.guildId! },
      data: { enabled: true, channelId: channel.id, messageId: sent.id, categoryId, supportRoleId: roleId }
    });

    await message.reply(`✅ Destek paneli <#${channel.id}> kanalına kuruldu.`);
  }
};

export const ticketKapat = {
  name: 'ticket-kapat',
  description: 'Destek talebini kapatır (transcript loga kaydedilir)',
  usage: '.ticket-kapat',
  category: 'tickets',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const ticket = await prisma.ticket.findFirst({
      where: { guildId: message.guildId!, channelId: message.channelId, status: 'open' }
    });
    const isStaff = message.member?.permissions.has('ManageChannels');
    if (!ticket && !isStaff) return message.reply('Bu kanal bir destek talebi değil.');
    if (ticket && ticket.userId !== message.author.id && !isStaff) {
      return message.reply('Bu talebi sadece sahibi veya yetkili kapatabilir.');
    }
    await closeTicket(ticket?.id || '', message.guildId!, ticket?.channelId || message.channelId, message.client as Client, message.author.tag);
  }
};

async function closeTicket(ticketId: string, guildId: string, channelId: string, client: Client, closedBy: string) {
  const guild = await client.guilds.fetch(guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(channelId).catch(() => null) : null;
  const ticket = ticketId ? await prisma.ticket.findUnique({ where: { id: ticketId } }).catch(() => null) : await prisma.ticket.findFirst({ where: { guildId, channelId, status: 'open' } }).catch(() => null);
  const effectiveTicketId = ticket?.id || ticketId;

  // Transcript'i kanal silinmeden önce üret ve logla
  if (guild && channel && (channel as any).isTextBased && (channel as any).isTextBased()) {
    try {
      const { attachment, summary } = await generateTranscript(channel as TextChannel, ticket, closedBy);
      const embed = new EmbedBuilder()
        .setTitle('🎫 Destek Talebi Kapatıldı (Transcript)')
        .setColor(0xED4245)
        .addFields(
          { name: 'Kanal', value: `#${(channel as any).name || channelId} (${channelId})`, inline: true },
          { name: 'Kapatan', value: closedBy, inline: true },
          { name: 'Açan', value: ticket?.userName ? `${ticket.userName} (${ticket.userId || '-'})` : (ticket?.userId || 'Bilinmiyor'), inline: true },
          { name: 'Özet', value: summary.slice(0, 1000) || '-', inline: false }
        )
        .setTimestamp(new Date());
      await sendLog(guild, guildId, 'ticket', embed, { files: [attachment] });
    } catch (e) {
      console.error('Ticket transcript oluşturma/gönderme hatası:', e);
      await sendLog(guild, guildId, 'ticket', logEmbed({
        title: 'Destek Talebi Kapatıldı',
        description: `Transcript oluşturulamadı: ${closedBy} (#${(channel as any)?.name || channelId})`,
        fields: [{ name: 'Kanal', value: `<#${channelId}>`, inline: true }]
      }, 'ticket')).catch(() => {});
    }
  } else if (guild) {
    await sendLog(guild, guildId, 'ticket', logEmbed({
      title: 'Destek Talebi Kapatıldı',
      description: `Talep ${closedBy} tarafından kapatıldı.`,
      fields: [{ name: 'Kanal', value: `<#${channelId}>`, inline: true }]
    }, 'ticket')).catch(() => {});
  }

  if (channel) await channel.delete(`Ticket kapatıldı: ${closedBy}`).catch(() => {});

  if (effectiveTicketId) {
    await prisma.ticket.update({
      where: { id: effectiveTicketId },
      data: { status: 'closed', closedAt: new Date().toISOString() }
    }).catch(() => {});
  }
}

export async function createTicket(userId: string, userName: string, guildId: string, client: Client) {
  const config = await getConfig(guildId);
  if (!config.enabled) return;

  const existing = await prisma.ticket.findFirst({ where: { guildId, userId, status: 'open' } });
  if (existing) {
    const user = await client.users.fetch(userId).catch(() => null);
    if (user) await user.send('🎫 Zaten açık bir destek talebin var.').catch(() => {});
    return;
  }

  const guild = await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) return;
  const parent = config.categoryId ? await guild.channels.fetch(config.categoryId).catch(() => null) : null;
  const overwrites: any[] = [
    { id: guildId, deny: [PermissionFlagsBits.ViewChannel] },
    { id: userId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }
  ];
  if (config.supportRoleId) {
    overwrites.push({ id: config.supportRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
  }

  const safeName = userName.replace(/[^a-z0-9ığüşöç]/gi, '').slice(0, 20).toLowerCase() || 'destek';
  const channel = await guild.channels.create({
    name: `destek-${safeName}`,
    type: ChannelType.GuildText,
    parent: (parent as CategoryChannel)?.id as any,
    permissionOverwrites: overwrites,
    topic: `${userName} · Destek talebi`
  }) as TextChannel;

  await prisma.ticket.create({
    data: {
      guildId, userId, userName, channelId: channel.id,
      status: 'open', createdAt: new Date().toISOString()
    }
  });

  const embed = new EmbedBuilder()
    .setTitle('🎫 Destek Talebi')
    .setDescription(`Merhaba <@${userId}>! Sorununu buraya yaz, yetkililer en kısa sürede yanıtlayacak.\n\nKapatmak için \`.ticket-kapat\` yaz veya aşağıdaki butonu kullan.`)
    .setColor(0x2ECC71);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('ticket_close').setLabel('Talebi Kapat').setEmoji('🔒').setStyle(ButtonStyle.Danger)
  );
  await channel.send({ content: `<@${userId}>`, embeds: [embed], components: [row] });
  await sendLog(guild, guildId, 'ticket', logEmbed({
    title: 'Yeni Destek Talebi',
    description: `${userName} yeni bir destek talebi açtı.`,
    fields: [{ name: 'Kanal', value: `<#${channel.id}>`, inline: true }]
  }, 'ticket'));
}

export function setupTicketInteractions(client: Client) {
  client.on('interactionCreate', async (interaction: Interaction) => {
    if (!interaction.isButton()) return;
    if (interaction.customId !== 'ticket_create' && interaction.customId !== 'ticket_close') return;

    try {
      if (interaction.customId === 'ticket_create') {
        await interaction.deferReply({ ephemeral: true }).catch(() => {});
        await createTicket(interaction.user.id, interaction.user.tag, interaction.guildId!, client);
        await interaction.editReply({ content: '✅ Destek talebin oluşturuldu. Açılan kanalı kontrol et.' }).catch(() => {});
      } else {
        const ticket = await prisma.ticket.findFirst({
          where: { guildId: interaction.guildId!, channelId: interaction.channelId, status: 'open' }
        });
        const allowed = ticket?.userId === interaction.user.id || interaction.memberPermissions?.has('ManageChannels');
        if (!allowed) {
          if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({ content: '❌ Bu talebi kapatma yetkin yok.', ephemeral: true }).catch(() => {});
          }
          return;
        }
        await interaction.deferReply({ ephemeral: true }).catch(() => {});
        await closeTicket(ticket?.id || '', interaction.guildId!, interaction.channelId, client, interaction.user.tag);
        await interaction.editReply({ content: '🔒 Talep kapatılıyor, transcript log kanalına kaydedilecek.' }).catch(() => {});
      }
    } catch (e) {
      console.error('Ticket etkileşim hatası:', e);
      const anyInt: any = interaction;
      if (!anyInt.replied && !anyInt.deferred) await anyInt.reply({ content: 'Bir hata oluştu.', ephemeral: true }).catch(() => {});
      else await anyInt.editReply({ content: 'Bir hata oluştu.' }).catch(() => {});
    }
  });
}
