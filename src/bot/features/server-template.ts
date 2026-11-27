/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits, Interaction } from 'discord.js';
import { prisma } from '../../database/prisma';
import { LOG_TYPES, clearLogChannelCache } from '../utils/log-router';

const pending = new Map<string, number>(); // key: guildId:userId -> expiresAt

function key(guildId: string, userId: string) { return `${guildId}:${userId}`; }

export const sunucukur = {
  name: 'sunucukur',
  description: 'Sunucu için hazır şablon (kategori/kanal/rol) oluşturur',
  usage: '.sunucukur',
  category: 'management',
  roleCategory: 'KURUCU',
  permissions: ['Administrator'],
  execute: async (message: Message) => {
    if (!message.guild || !message.member) return;
    // Ek güvenlik: sadece sunucu sahibi veya Administrator izni olanlar
    if (message.author.id !== message.guild.ownerId && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply('Bu komutu kullanmak için sunucu sahibi veya yönetici olmalısın.');
    }

    const embed = new EmbedBuilder()
      .setTitle('🏗️ Sunucu Kurulum Şablonu')
      .setDescription(
        '**Dikkat:** Bu işlem sunucunuza hazır bir şablon ekler (roller, kategoriler ve kanallar oluşturur).\n\n' +
        '• Mevcut kanallar/roller **silinmez**; yeni öğeler eklenir.\n' +
        '• İşlem birkaç saniye sürebilir ve geri alınamaz.\n' +
        '• Devam etmek istiyorsanız **Onayla** butonuna basın.\n\n' +
        '_Sadece bu komutu kullanan kişi 60 saniye içinde onay verebilir._'
      )
      .setColor(0xE67E22)
      .setTimestamp();

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`svsetup_confirm:${message.author.id}`).setLabel('Onayla').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`svsetup_cancel:${message.author.id}`).setLabel('İptal').setStyle(ButtonStyle.Secondary)
    );

    pending.set(key(message.guild.id, message.author.id), Date.now() + 60_000);
    await message.reply({ embeds: [embed], components: [row] });
  }
};

async function buildTemplate(guild: any) {
  const reason = 'ASPHODEL sunucu kurulum şablonu';

  // Roller
  const rolesSpec = [
    { name: '👑 | Kurucu', color: 0xF1C40F },
    { name: '🛡️ | Yönetim', color: 0xE74C3C },
    { name: '🔧 | Yetkili', color: 0x3498DB },
    { name: '✅ | Kayıtlı', color: 0x2ECC71 },
    { name: '🎉 | Üye', color: 0x95A5A6 }
  ];
  for (const r of rolesSpec) {
    if (!guild.roles.cache.find((x: any) => x.name === r.name)) {
      await guild.roles.create({ name: r.name, color: r.color, reason }).catch(() => {});
    }
  }

  // Kategoriler ve kanallar
  const structure: Array<{ category: string; channels: Array<{ name: string; type: ChannelType.GuildText | ChannelType.GuildVoice | ChannelType.GuildAnnouncement }> }> = [
    {
      category: '📌 | BİLGİLENDİRME',
      channels: [
        { name: '📢︱duyurular', type: ChannelType.GuildAnnouncement },
        { name: '📜︱kurallar', type: ChannelType.GuildText },
        { name: '🎉︱hoş-geldin', type: ChannelType.GuildText },
        { name: '👋︱ayrılanlar', type: ChannelType.GuildText }
      ]
    },
    {
      category: '💬 | METİN KANALLARI',
      channels: [
        { name: '💬︱sohbet', type: ChannelType.GuildText },
        { name: '🤖︱bot-komut', type: ChannelType.GuildText },
        { name: '📷︱medya', type: ChannelType.GuildText },
        { name: '💡︱öneriler', type: ChannelType.GuildText }
      ]
    },
    {
      category: '🔊 | SES KANALLARI',
      channels: [
        { name: '🔊︱Sohbet 1', type: ChannelType.GuildVoice },
        { name: '🔊︱Sohbet 2', type: ChannelType.GuildVoice },
        { name: '🎵︱Müzik', type: ChannelType.GuildVoice }
      ]
    },
    {
      category: '🛠️ | YÖNETİM',
      channels: [
        { name: '📋︱mod-log', type: ChannelType.GuildText },
        { name: '🛡️︱guard-log', type: ChannelType.GuildText }
      ]
    },
    {
      category: '📝 | LOG KANALLARI',
      channels: LOG_TYPES.map(t => ({ name: t.channel, type: ChannelType.GuildText }))
    }
  ];

  for (const group of structure) {
    let category = guild.channels.cache.find((c: any) => c.type === ChannelType.GuildCategory && c.name === group.category);
    if (!category) {
      category = await guild.channels.create({ name: group.category, type: ChannelType.GuildCategory, reason }).catch(() => null);
    }
    if (!category) continue;
    for (const ch of group.channels) {
      const exists = guild.channels.cache.find((c: any) => c.parentId === category.id && c.name === ch.name);
      if (!exists) {
        await guild.channels.create({ name: ch.name, type: ch.type, parent: category.id, reason }).catch(() => {});
      }
    }
  }

  // Oluşturulan log kanallarını türlerle otomatik eşle (panelde elle ID girmeye gerek kalmaz).
  const logCategory = guild.channels.cache.find((c: any) => c.type === ChannelType.GuildCategory && c.name === '📝 | LOG KANALLARI');
  if (logCategory) {
    for (const type of LOG_TYPES) {
      const ch = guild.channels.cache.find((c: any) => c.parentId === logCategory.id && c.name === type.channel);
      if (!ch) continue;
      const current = await (prisma as any).logChannel.findUnique({
        where: { guildId_type: { guildId: guild.id, type: type.key } }
      }).catch(() => null);
      if (current?.channelId) continue; // panelden/manuel ayarlanmış eşlemeyi koru
      await (prisma as any).logChannel.upsert({
        where: { guildId_type: { guildId: guild.id, type: type.key } },
        update: { channelId: ch.id, enabled: true, updatedAt: new Date().toISOString() },
        create: { guildId: guild.id, type: type.key, channelId: ch.id, enabled: true, updatedAt: new Date().toISOString() }
      }).catch(() => {});
    }
    clearLogChannelCache(guild.id);
  }
}

export function setupServerTemplate(client: Client) {
  client.on('interactionCreate', async (interaction: Interaction) => {
    try {
      if (!interaction.isButton()) return;
      const [kind, ownerId] = interaction.customId.split(':');
      if (kind !== 'svsetup_confirm' && kind !== 'svsetup_cancel') return;
      if (!interaction.guild) return;

      if (interaction.user.id !== ownerId) {
        return interaction.reply({ content: 'Bu işlemi sadece komutu kullanan kişi onaylayabilir.', ephemeral: true });
      }

      const k = key(interaction.guild.id, ownerId);
      const exp = pending.get(k) || 0;
      pending.delete(k);
      if (Date.now() > exp) {
        await interaction.update({ content: '⏳ Onay süresi doldu. Lütfen komutu tekrar kullanın.', embeds: [], components: [] }).catch(() => {});
        return;
      }

      if (kind === 'svsetup_cancel') {
        await interaction.update({ content: '❌ Sunucu kurulum işlemi iptal edildi.', embeds: [], components: [] }).catch(() => {});
        return;
      }

      await interaction.update({ content: '⏳ Sunucu şablonu oluşturuluyor, lütfen bekleyin...', embeds: [], components: [] }).catch(() => {});
      await buildTemplate(interaction.guild);
      await interaction.editReply({ content: '✅ Sunucu şablonu başarıyla oluşturuldu. Roller ve kanallar eklenmiştir (mevcut öğeler korunmuştur).', embeds: [], components: [] }).catch(() => {});
    } catch (e) {
      console.error('Sunucukur hatası:', e);
      const anyI: any = interaction;
      if (anyI.deferred || anyI.replied) {
        await anyI.editReply({ content: '❌ Şablon oluşturulurken bir hata oluştu. Bot izinlerini kontrol edin.', embeds: [], components: [] }).catch(() => {});
      }
    }
  });
}
