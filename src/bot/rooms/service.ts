/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import {
  Client,
  GuildMember,
  VoiceState,
  VoiceChannel,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  Interaction
} from 'discord.js';
import { prisma } from '../../database/prisma';
import { sendToLogChannel, formatDuration } from '../utils/helpers';

const PREFIX = 'room_';

const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Yeni açılan kanalda izinler yayılana kadar taşımayı birkaç kez dener. */
async function moveMemberToRoom(member: GuildMember, channel: VoiceChannel, client: Client): Promise<boolean> {
  const guild = channel.guild || member.guild;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const fresh = await guild.members.fetch(member.id).catch(() => member);
      if (fresh.voice.channelId === channel.id) return true;
      await fresh.voice.setChannel(channel);
      return true;
    } catch (e: any) {
      const message = e?.message || String(e);
      const detail = [
        `user=${member.id}`,
        `channel=${channel.id}`,
        `code=${e?.code ?? '-'}`,
        `http=${e?.httpStatus ?? '-'}`,
        `raw=${e?.rawError ? JSON.stringify(e.rawError).slice(0, 300) : '-'}`
      ].join(' ');
      if (attempt === 3) console.error('[odalar] Üye özel odaya taşınamadı:', message, detail);
      else console.log(`[odalar] Taşıma yeniden deneniyor (${attempt + 1}/4): ${message} ${detail}`);
      await delay(350 * (attempt + 1));
    }
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Ayarlar                                                             */
/* ------------------------------------------------------------------ */

export async function getRoomConfig(guildId: string) {
  let config = await prisma.privateRoomConfig.findUnique({ where: { guildId } });
  if (!config) {
    config = await prisma.privateRoomConfig.create({ data: { guildId } });
  }
  return config;
}

/* ------------------------------------------------------------------ */
/* Panel görünümü                                                      */
/* ------------------------------------------------------------------ */

function panelPayload(room: any, channel: VoiceChannel | null) {
  const name = channel?.name || room.name;
  const members = channel ? [...channel.members.filter(m => !m.user.bot).values()] : [];
  const memberList = members.length ? members.map(m => `• ${m.user.tag}`).join('\n') : '• (boş)';

  const embed = new EmbedBuilder()
    .setTitle('🚪 Özel Oda Kontrol Paneli')
    .setDescription(`**${name}** odasının sahibi sensin. Aşağıdaki butonlarla odayı yönetebilirsin.`)
    .addFields(
      { name: '🔒 Durum', value: room.locked ? 'Kilitli' : 'Açık', inline: true },
      { name: '👥 Limit', value: room.userLimit ? String(room.userLimit) : 'Sınırsız', inline: true },
      { name: '🕒 Yaş', value: formatDuration(Date.now() - Date.parse(room.createdAt || new Date().toISOString())), inline: true },
      { name: 'İçeridekiler', value: memberList }
    )
    .setColor(0x5865F2)
    .setFooter({ text: `Oda ID: ${room.id}` });

  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`${PREFIX}lock:${room.id}`).setLabel('Kilitle').setEmoji('🔒').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`${PREFIX}unlock:${room.id}`).setLabel('Kilidi Aç').setEmoji('🔓').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`${PREFIX}rename:${room.id}`).setLabel('Ad Değiştir').setEmoji('✏️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${PREFIX}limit:${room.id}`).setLabel('Kişi Limiti').setEmoji('👥').setStyle(ButtonStyle.Secondary)
  );

  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`${PREFIX}kick:${room.id}`).setLabel('Kullanıcı At').setEmoji('🚫').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${PREFIX}transfer:${room.id}`).setLabel('Sahipliği Devret').setEmoji('🔄').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${PREFIX}refresh:${room.id}`).setLabel('Yenile').setEmoji('🔄').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${PREFIX}delete:${room.id}`).setLabel('Odayı Sil').setEmoji('🗑️').setStyle(ButtonStyle.Danger)
  );

  return { embeds: [embed], components: [row1, row2] };
}

async function fetchRoomChannel(room: any, client: Client): Promise<VoiceChannel | null> {
  try {
    const guild = await client.guilds.fetch(room.guildId);
    const channel = await guild.channels.fetch(room.channelId).catch(() => null);
    return channel?.type === ChannelType.GuildVoice ? channel as VoiceChannel : null;
  } catch {
    return null;
  }
}

async function resolvePanelTarget(room: any, channelId: string, client: Client): Promise<any | null> {
  try {
    if (channelId === 'dm') {
      const user = await client.users.fetch(room.ownerId).catch(() => null);
      return user ? await user.createDM().catch(() => null) : null;
    }
    const guild = await client.guilds.fetch(room.guildId).catch(() => null);
    const channel = guild ? await guild.channels.fetch(channelId).catch(() => null) : null;
    return channel && typeof (channel as any).messages?.fetch === 'function' ? channel : null;
  } catch {
    return null;
  }
}

async function disablePanelMessage(room: any, text: string, client: Client) {
  if (!room?.panelMessageId || !room?.panelChannelId) return;
  const target = await resolvePanelTarget(room, room.panelChannelId, client);
  if (!target) return;
  const msg = await target.messages.fetch(room.panelMessageId).catch(() => null);
  if (msg) await msg.edit({ content: text, embeds: [], components: [] }).catch(() => {});
}

async function closePreviousPanel(previous: any, nextChannelId: string, client: Client) {
  if (!previous?.panelMessageId || !previous?.panelChannelId || previous.panelChannelId === nextChannelId) return;
  await disablePanelMessage(previous, '🚪 Kontrol paneli başka kanala taşındı.', client);
}

async function deliverPanel(room: any, channel: VoiceChannel | null, client: Client, member?: GuildMember, previousOwnerId?: string) {
  const payload = panelPayload(room, channel);
  const previous = {
    panelMessageId: room.panelMessageId,
    panelChannelId: room.panelChannelId,
    ownerId: previousOwnerId || room.ownerId,
    guildId: room.guildId
  };

  // Öncelik: yeni açılan özel odanın kendi sohbeti. Discord ses kanallarında
  // sohbet destinations desteklendiği için panel doğrudan oraya gönderilir.
  if (channel && typeof (channel as any).send === 'function') {
    try {
      const existing = previous.panelChannelId === channel.id && previous.panelMessageId
        ? await (channel as any).messages.fetch(previous.panelMessageId).catch(() => null)
        : null;
      const msg = existing ? await existing.edit(payload) : await (channel as any).send(payload);

      await prisma.privateRoom.update({
        where: { id: room.id },
        data: { panelMessageId: msg.id, panelChannelId: channel.id }
      });
      await closePreviousPanel(previous, channel.id, client);
      return;
    } catch (e) {
      console.error('[odalar] Oda sohbetine panel gönderilemedi, DM deneniyor:', e instanceof Error ? e.message : e);
    }
  }

  // Oda sohbeti kullanılamıyorsa DM'e gönder; DM kapalıysa log/lobi kanalına düşür.
  try {
    const user = member || await client.users.fetch(room.ownerId);
    const dm = await user.createDM();
    const existing = previous.panelChannelId === 'dm' && previous.panelMessageId
      ? await dm.messages.fetch(previous.panelMessageId).catch(() => null)
      : null;
    const msg = existing ? await existing.edit(payload) : await dm.send(payload);

    await prisma.privateRoom.update({
      where: { id: room.id },
      data: { panelMessageId: msg.id, panelChannelId: 'dm' }
    });
    await closePreviousPanel(previous, 'dm', client);
    return;
  } catch { /* DM kapalı */ }

  try {
    const config = await getRoomConfig(room.guildId);
    const guild = await client.guilds.fetch(room.guildId);
    const targetId = config.lobbyChannelId || guild.channels.cache.find((c: any) => c.isTextBased() && c.name.includes('log'))?.id;
    if (!targetId) return;
    const target: any = await guild.channels.fetch(targetId).catch(() => null);
    if (!target?.isTextBased()) return;

    const content = `<@${room.ownerId}> özel oda panelin (DM'ini açarsan oraya gönderilir):`;
    const existing = previous.panelChannelId === target.id && previous.panelMessageId
      ? await target.messages.fetch(previous.panelMessageId).catch(() => null)
      : null;
    const msg = existing
      ? await existing.edit({ content, ...payload })
      : await target.send({ content, ...payload });

    await prisma.privateRoom.update({
      where: { id: room.id },
      data: { panelMessageId: msg.id, panelChannelId: target.id }
    });
    await closePreviousPanel(previous, target.id, client);
  } catch (e) {
    console.error('Oda paneli gönderilemedi:', e);
  }
}

export async function refreshPanel(roomId: string, client: Client) {
  const room = await prisma.privateRoom.findUnique({ where: { id: roomId } });
  if (!room) return;
  const channel = await fetchRoomChannel(room, client);
  await deliverPanel(room, channel, client);
}

/* ------------------------------------------------------------------ */
/* Oda oluşturma / silme                                               */
/* ------------------------------------------------------------------ */

export async function createRoom(member: GuildMember, triggerChannel: VoiceChannel, client: Client) {
  const guild = member.guild;
  const config = await getRoomConfig(guild.id);
  if (!config.enabled) return null;

  const moveAndWarn = async (target: VoiceChannel) => {
    const moved = await moveMemberToRoom(member, target, client);
    if (!moved) {
      await sendToLogChannel(guild, guild.id, `⚠️ ${member.user.tag} özel odaya taşınamadı. Botun "Üyeleri taşı" (Move Members) yetkisini kontrol et.`).catch(() => {});
    }
  };

  // Aynı sahibin aktif odası varsa sadece oraya taşı.
  const existing = await prisma.privateRoom.findUnique({
    where: { guildId_ownerId: { guildId: guild.id, ownerId: member.id } }
  });
  if (existing) {
    const channel = await fetchRoomChannel(existing, client);
    if (channel) {
      await moveAndWarn(channel);
      await deliverPanel(existing, channel, client, member);
      return existing;
    }
    await prisma.privateRoom.delete({ where: { id: existing.id } }).catch(() => {});
  }

  const name = sanitizeName(config.defaultName.replace('{user}', member.user.username));
  const parent = config.categoryId
    ? await guild.channels.fetch(config.categoryId).catch(() => null)
    : triggerChannel.parent;

  const channel = await guild.channels.create({
    name,
    type: ChannelType.GuildVoice,
    parent: parent?.id as any,
    userLimit: config.defaultLimit || 0,
    permissionOverwrites: [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: member.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
          PermissionFlagsBits.ManageChannels
        ]
      },
      ...(guild.members.me ? [{
        id: guild.members.me.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
          PermissionFlagsBits.SendMessages
        ]
      }] : [])
    ]
  }) as VoiceChannel;

  await moveAndWarn(channel);

  const room = await prisma.privateRoom.create({
    data: {
      guildId: guild.id,
      ownerId: member.id,
      ownerName: member.user.tag,
      channelId: channel.id,
      name,
      userLimit: config.defaultLimit || 0,
      createdAt: new Date().toISOString()
    }
  });

  await deliverPanel(room, channel, client, member);
  await sendToLogChannel(guild, guild.id, `🚪 ${member.user.tag} için özel oda açıldı: **${channel.name}**`);
  return room;
}

function sanitizeName(value: string): string {
  return value.replace(/[^\w\sğüşıöçĞÜŞİÖÇ\-'']/gu, '').trim().slice(0, 90) || 'Özel Oda';
}

export async function deleteRoom(roomId: string, client: Client, reason = 'Oda silindi') {
  const room = await prisma.privateRoom.findUnique({ where: { id: roomId } });
  if (!room) return;

  const channel = await fetchRoomChannel(room, client);
  if (channel) await channel.delete(reason).catch(() => {});

  // Paneli nerede duruyorsa kapat (oda sohbeti, DM veya lobi).
  await disablePanelMessage(
    room,
    `🚪 **${room.name}** odası silindi (${reason}). Yeni bir oda açmak için "Özel Oda Oluştur" kanalına katıl.`,
    client
  );

  await prisma.privateRoom.delete({ where: { id: roomId } }).catch(() => {});
  const guild = await client.guilds.fetch(room.guildId).catch(() => null);
  if (guild) await sendToLogChannel(guild, room.guildId, `🚪 ${room.ownerName} odası silindi: ${reason}`);
}

/* ------------------------------------------------------------------ */
/* Ses olayları                                                        */
/* ------------------------------------------------------------------ */

export async function handleVoiceStateForRooms(oldState: VoiceState, newState: VoiceState) {
  const guild = newState.guild;
  const member = newState.member || oldState.member;
  if (!member || member.user.bot) return;

  const config = await getRoomConfig(guild.id);
  if (!config.enabled) return;

  const triggerChannel = newState.channel;
  const isTrigger = !!triggerChannel && (
    (config.triggerChannelId && triggerChannel.id === config.triggerChannelId) ||
    (!config.triggerChannelId && triggerChannel.name.toLocaleLowerCase('tr') === config.triggerName.toLocaleLowerCase('tr'))
  );

  if (isTrigger && triggerChannel && (!oldState.channelId || oldState.channelId !== triggerChannel.id)) {
    await createRoom(member as GuildMember, triggerChannel as VoiceChannel, newState.client);
    return;
  }

  // Kişi özel odada mı?
  const checkedChannel = newState.channel || oldState.channel;
  if (!checkedChannel) return;
  const room = await prisma.privateRoom.findUnique({ where: { channelId: checkedChannel.id } });
  if (!room) return;

  const channel = await fetchRoomChannel(room, newState.client);
  if (!channel) {
    await prisma.privateRoom.delete({ where: { id: room.id } }).catch(() => {});
    return;
  }

  const humans = [...channel.members.values()].filter(m => !m.user.bot);
  if (humans.length === 0) {
    await deleteRoom(room.id, newState.client, 'Oda boşaldı');
    return;
  }

  await refreshPanel(room.id, newState.client);
}

/* ------------------------------------------------------------------ */
/* Etkileşimler (buton / modal / select)                               */
/* ------------------------------------------------------------------ */

function parseRoomId(customId: string): { action: string; roomId: string } | null {
  if (!customId.startsWith(PREFIX)) return null;
  const [action, roomId] = customId.slice(PREFIX.length).split(':');
  return roomId ? { action, roomId } : null;
}

async function requireOwner(interaction: any, roomId: string) {
  const room = await prisma.privateRoom.findUnique({ where: { id: roomId } });
  if (!room) {
    await interaction.reply({ content: 'Bu oda artık mevcut değil.', ephemeral: true }).catch(() => {});
    return null;
  }
  if (room.ownerId !== interaction.user.id) {
    await interaction.reply({ content: '❌ Bu panel sana ait değil.', ephemeral: true }).catch(() => {});
    return null;
  }
  return room;
}

async function memberSelect(room: any, client: Client, action: string) {
  const channel = await fetchRoomChannel(room, client);
  const options = channel
    ? [...channel.members.values()].filter(m => !m.user.bot && m.id !== room.ownerId).slice(0, 25).map(m => ({
        label: m.user.username.slice(0, 90),
        value: m.id,
        description: `ID: ${m.id}`
      }))
    : [];

  if (!options.length) return null;

  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`${PREFIX}${action}_select:${room.id}`)
      .setPlaceholder(action === 'kick' ? 'Atılacak kullanıcıyı seç' : 'Yeni sahibi seç')
      .addOptions(options)
  );
}

export function setupRoomInteractions(client: Client) {
  // Web panelden "sil" isteği verilen odaları periyodik olarak temizle.
  setInterval(async () => {
    try {
      const requested = await prisma.privateRoom.findMany({ where: { removeRequested: true } });
      for (const room of requested) await deleteRoom(room.id, client, 'Panel üzerinden silindi');
    } catch (e) {
      console.error('Panel oda silme senkronu hatası:', e);
    }
  }, 15_000).unref();

  client.on('interactionCreate', async (interaction: Interaction) => {
    try {
      if (interaction.isButton()) await handleButton(interaction as any, client);
      else if (interaction.isModalSubmit()) await handleModal(interaction as any, client);
      else if (interaction.isStringSelectMenu()) await handleSelect(interaction as any, client);
    } catch (e) {
      console.error('Oda paneli etkileşim hatası:', e);
      const anyInt: any = interaction;
      if (!anyInt.replied) await anyInt.reply({ content: 'Bir hata oluştu.', ephemeral: true }).catch(() => {});
    }
  });
}

async function handleButton(interaction: any, client: Client) {
  const parsed = parseRoomId(interaction.customId);
  if (!parsed) return;

  if (parsed.action === 'refresh') {
    await interaction.deferUpdate().catch(() => {});
    await refreshPanel(parsed.roomId, client);
    return;
  }

  const room = await requireOwner(interaction, parsed.roomId);
  if (!room) return;
  const channel = await fetchRoomChannel(room, client);
  if (!channel) {
    await interaction.reply({ content: 'Oda kanalı bulunamadı.', ephemeral: true });
    return;
  }

  switch (parsed.action) {
    case 'lock':
      await channel.permissionOverwrites.edit(room.guildId, { Connect: false });
      await prisma.privateRoom.update({ where: { id: room.id }, data: { locked: true } });
      await interaction.reply({ content: '🔒 Oda kilitlendi.', ephemeral: true });
      break;

    case 'unlock':
      await channel.permissionOverwrites.edit(room.guildId, { Connect: null });
      await prisma.privateRoom.update({ where: { id: room.id }, data: { locked: false } });
      await interaction.reply({ content: '🔓 Oda kilidi açıldı.', ephemeral: true });
      break;

    case 'rename': {
      const modal = new ModalBuilder()
        .setCustomId(`${PREFIX}rename_modal:${room.id}`)
        .setTitle('Oda Adını Değiştir')
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('room_name_input')
            .setLabel('Yeni oda adı')
            .setStyle(TextInputStyle.Short)
            .setMaxLength(90)
            .setValue(channel.name)
            .setRequired(true)
        ));
      await interaction.showModal(modal);
      return;
    }

    case 'limit': {
      const modal = new ModalBuilder()
        .setCustomId(`${PREFIX}limit_modal:${room.id}`)
        .setTitle('Kişi Limiti')
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('room_limit_input')
            .setLabel('Limit (0 = sınırsız)')
            .setStyle(TextInputStyle.Short)
            .setMaxLength(2)
            .setValue(String(room.userLimit || 0))
            .setRequired(true)
        ));
      await interaction.showModal(modal);
      return;
    }

    case 'kick':
    case 'transfer': {
      const row = await memberSelect(room, client, parsed.action);
      if (!row) {
        await interaction.reply({ content: 'Seçilebilecek başka üye yok.', ephemeral: true });
        return;
      }
      await interaction.reply({ content: 'Kullanıcı seç:', ephemeral: true, components: [row] });
      return;
    }

    case 'delete':
      await interaction.deferReply({ ephemeral: true });
      await deleteRoom(room.id, client, 'Sahip sildi');
      await interaction.editReply({ content: '🗑️ Oda silindi.' });
      return;
  }

  await refreshPanel(room.id, client);
}

async function handleModal(interaction: any, client: Client) {
  const parsed = parseRoomId(interaction.customId);
  if (!parsed) return;
  const room = await requireOwner(interaction, parsed.roomId);
  if (!room) return;
  const channel = await fetchRoomChannel(room, client);
  if (!channel) return interaction.reply({ content: 'Oda bulunamadı.', ephemeral: true });

  if (parsed.action === 'rename_modal') {
    const name = sanitizeName(interaction.fields.getTextInputValue('room_name_input'));
    await channel.setName(name);
    await prisma.privateRoom.update({ where: { id: room.id }, data: { name } });
    await interaction.reply({ content: `✏️ Oda adı **${name}** olarak değiştirildi.`, ephemeral: true });
  } else if (parsed.action === 'limit_modal') {
    const limit = Math.min(99, Math.max(0, parseInt(interaction.fields.getTextInputValue('room_limit_input')) || 0));
    await channel.setUserLimit(limit);
    await prisma.privateRoom.update({ where: { id: room.id }, data: { userLimit: limit } });
    await interaction.reply({ content: `👥 Kişi limiti **${limit || 'sınırsız'}** olarak ayarlandı.`, ephemeral: true });
  }

  await refreshPanel(room.id, client);
}

async function handleSelect(interaction: any, client: Client) {
  const parsed = parseRoomId(interaction.customId);
  if (!parsed) return;
  const room = await requireOwner(interaction, parsed.roomId);
  if (!room) return;
  const channel = await fetchRoomChannel(room, client);
  if (!channel) return interaction.reply({ content: 'Oda bulunamadı.', ephemeral: true });

  const targetId = interaction.values[0];

  if (parsed.action === 'kick_select') {
    const member = await channel.guild.members.fetch(targetId).catch(() => null);
    if (!member?.voice.channelId || member.voice.channelId !== channel.id) {
      return interaction.reply({ content: 'Kullanıcı artık odada değil.', ephemeral: true, components: [] });
    }
    await member.voice.disconnect('Oda sahibi tarafından atıldı').catch(() => {});
    await interaction.reply({ content: `🚫 <@${targetId}> odadan atıldı.`, ephemeral: true, components: [] });
  } else if (parsed.action === 'transfer_select') {
    const member = await channel.guild.members.fetch(targetId).catch(() => null);
    if (!member) return interaction.reply({ content: 'Kullanıcı bulunamadı.', ephemeral: true, components: [] });

    await channel.permissionOverwrites.edit(room.ownerId, { ManageChannels: null, ViewChannel: null, Connect: null, Speak: null });
    await channel.permissionOverwrites.edit(targetId, {
      ViewChannel: true, Connect: true, Speak: true, ManageChannels: true
    });

    await prisma.privateRoom.update({
      where: { id: room.id },
      data: { ownerId: targetId, ownerName: member.user.tag }
    });

    await interaction.reply({ content: `🔄 Oda sahipliği <@${targetId}> kullanıcısına devredildi.`, ephemeral: true, components: [] });

    // Panel oda sohbetinde güncellenir; eski sahibin DM paneli varsa kapatılır.
    const updated = await prisma.privateRoom.findUnique({ where: { id: room.id } });
    if (updated) await deliverPanel(updated, channel, client, member as GuildMember, room.ownerId);
  }

  await refreshPanel(room.id, client);
}
