/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, AuditLogEvent } from 'discord.js';
import { getGuardConfig, isWhitelisted } from './config';
import { logEmbed, sendLog } from '../utils/log-router';

const spamMessages = new Map<string, Message[]>();
const raidAttempts = new Map<string, { count: number; expires: number }>();

/** Denetim kaydından işlemi yapan kullanıcıyı bulur (15 sn içinde). */
async function getActor(guild: any, type: AuditLogEvent) {
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 1 });
    const entry = logs.entries.first();
    if (!entry?.executor || entry.executor.bot) return null;
    if (Date.now() - entry.createdTimestamp > 15_000) return null;
    return entry.executor as any;
  } catch {
    return null;
  }
}

async function actorAllowed(guild: any, actor: any, guildId: string): Promise<boolean> {
  if (!actor) return true; // belirlenemedi -> güvenli tarafta kal, işlem yapma
  if (actor.id === guild.ownerId) return true;
  if (await isWhitelisted(guildId, actor.id)) return true;
  const member = await guild.members.fetch(actor.id).catch(() => null);
  return !!member?.permissions?.has('ManageGuild');
}

async function applyPunishment(guild: any, actor: any, config: any, reason: string) {
  if (!actor) return;
  const member = await guild.members.fetch(actor.id).catch(() => null);
  if (!member || member.id === guild.ownerId) return;

  try {
    if (config.punishment === 'ban') await member.ban({ reason });
    else if (config.punishment === 'kick') await member.kick(reason);
    else if (config.punishment === 'mute') await member.timeout(60 * 60 * 1000, reason);
  } catch { /* yetki yoksa sessizce geç */ }

  await sendLog(guild, guild.id, 'protection', logEmbed({
    title: 'Koruma Tetiklendi',
    description: `${actor.tag} yetkisiz bir işlem gerçekleştirdi.`,
    fields: [
      { name: 'Şüpheli', value: `${actor.tag} (<@${actor.id}>) || \`${actor.id}\``, inline: false },
      { name: 'Sebep', value: reason, inline: false },
      { name: 'Ceza', value: String(config.punishment || '-'), inline: true }
    ]
  }, 'protection'));
}

async function blocked(guild: any, actor: any, config: any, reason: string, action: () => Promise<any>) {
  if (await actorAllowed(guild, actor, guild.id)) return;
  await action().catch(() => {});
  await applyPunishment(guild, actor, config, reason);
}

export function setupGuardEvents(client: Client) {
  // --- Mesaj bazlı korumalar ---
  client.on('messageCreate', async (message: Message) => {
    if (!message.guild) return;
    const config = await getGuardConfig(message.guildId!);

    // Bot / webhook mesajları (prefix-handler bunları atlar, burada yakalanır)
    if (message.author.id === client.user?.id) return;

    if (message.webhookId) {
      if (config.webhookGuardEnabled && !(await isWhitelisted(message.guildId!, message.author.id))) {
        await message.delete().catch(() => {});
        await (message.channel as any).send({ content: '🪝 Webhook mesajları bu sunucuda yasaktır.' }).catch(() => {});
      }
      return;
    }

    if (message.author.bot) {
      const exempt = config.botMessageWhitelist.includes(message.author.id)
        || (await isWhitelisted(message.guildId!, message.author.id));
      if (config.botGuardEnabled && !exempt) {
        await message.delete().catch(() => {});
        await (message.channel as any).send({ content: '🤖 Botların mesaj göndermesi yasaktır.' }).catch(() => {});
      }
      return;
    }

    if (await isWhitelisted(message.guildId!, message.author.id)) return;

    if (config.urlGuardEnabled) await checkUrlGuard(message, config);
    if (config.antiSpamEnabled) await checkSpam(message, config);
  });

  // --- Anti-raid ---
  client.on('guildMemberAdd', async (member: any) => {
    if (member.user.bot || !(await isWhitelisted(member.guild.id, member.id))) return;
    const config = await getGuardConfig(member.guild.id);
    if (config.antiRaidEnabled) await checkRaid(member, config);
  });

  // --- Kanal koruması ---
  client.on('channelCreate', async (channel: any) => {
    if (!channel?.guild) return; // DM kanallarında guild yok
    const config = await getGuardConfig(channel.guild.id);
    if (!config.channelGuardEnabled) return;
    const actor = await getActor(channel.guild, AuditLogEvent.ChannelCreate);
    await blocked(channel.guild, actor, config, 'Yetkisiz kanal oluşturma', async () => channel.delete());
  });

  client.on('channelDelete', async (channel: any) => {
    if (!('guild' in channel)) return;
    const config = await getGuardConfig(channel.guild.id);
    if (!config.channelGuardEnabled) return;
    const actor = await getActor(channel.guild, AuditLogEvent.ChannelDelete);
    await blocked(channel.guild, actor, config, 'Yetkisiz kanal silme', async () => {});
  });

  client.on('channelUpdate', async (_old: any, channel: any) => {
    if (!channel?.guild) return;
    const config = await getGuardConfig(channel.guild.id);
    if (!config.channelGuardEnabled) return;
    const actor = await getActor(channel.guild, AuditLogEvent.ChannelUpdate);
    await blocked(channel.guild, actor, config, 'Yetkisiz kanal değişikliği', async () => {
      if (_old.name !== channel.name) await channel.setName(_old.name).catch(() => {});
      if (_old.topic !== channel.topic && 'topic' in channel) await channel.setTopic(_old.topic).catch(() => {});
    });
  });

  // --- Rol koruması ---
  client.on('roleCreate', async (role: any) => {
    if (!role?.guild) return;
    const config = await getGuardConfig(role.guild.id);
    if (!config.roleGuardEnabled) return;
    const actor = await getActor(role.guild, AuditLogEvent.RoleCreate);
    await blocked(role.guild, actor, config, 'Yetkisiz rol oluşturma', async () => role.delete());
  });

  client.on('roleDelete', async (role: any) => {
    if (!role?.guild) return;
    const config = await getGuardConfig(role.guild.id);
    if (!config.roleGuardEnabled) return;
    const actor = await getActor(role.guild, AuditLogEvent.RoleDelete);
    await blocked(role.guild, actor, config, 'Yetkisiz rol silme', async () => {});
  });

  client.on('roleUpdate', async (oldRole: any, role: any) => {
    if (!role?.guild) return;
    const config = await getGuardConfig(role.guild.id);
    if (!config.roleGuardEnabled) return;
    const actor = await getActor(role.guild, AuditLogEvent.RoleUpdate);
    await blocked(role.guild, actor, config, 'Yetkisiz rol değişikliği', async () => {
      if (oldRole.name !== role.name) await role.setName(oldRole.name).catch(() => {});
      if (!oldRole.permissions.equals(role.permissions)) await role.setPermissions(oldRole.permissions.bitfield).catch(() => {});
      if (oldRole.color !== role.color) await role.setColor(oldRole.color).catch(() => {});
    });
  });

  // --- Webhook koruması ---
  client.on('webhooksUpdate', async (data: any) => {
    const guild = data?.guild;
    if (!guild) return;
    const config = await getGuardConfig(guild.id);
    if (!config.webhookGuardEnabled) return;

    const actor = await getActor(guild, AuditLogEvent.WebhookCreate);
    if (!actor || await actorAllowed(guild, actor, guild.id)) return;

    try {
      const logs = await guild.fetchAuditLogs({ type: AuditLogEvent.WebhookCreate, limit: 1 });
      const targetId = logs.entries.first()?.target?.id;
      if (targetId) {
        const hook = await guild.fetchWebhooks().then(list => list.find((w: any) => w.id === targetId)).catch(() => null);
        if (hook) await hook.delete().catch(() => {});
      }
    } catch { /* yoksay */ }

    await applyPunishment(guild, actor, config, 'Yetkisiz webhook oluşturma');
  });

  // --- Emoji koruması ---
  client.on('emojiCreate', async (emoji: any) => {
    if (!emoji?.guild) return;
    const config = await getGuardConfig(emoji.guild.id);
    if (!config.emojiGuardEnabled) return;
    const actor = await getActor(emoji.guild, AuditLogEvent.EmojiCreate);
    await blocked(emoji.guild, actor, config, 'Yetkisiz emoji oluşturma', async () => emoji.delete());
  });

  client.on('emojiDelete', async (emoji: any) => {
    if (!emoji?.guild) return;
    const config = await getGuardConfig(emoji.guild.id);
    if (!config.emojiGuardEnabled) return;
    const actor = await getActor(emoji.guild, AuditLogEvent.EmojiDelete);
    await blocked(emoji.guild, actor, config, 'Yetkisiz emoji silme', async () => {});
  });

  client.on('emojiUpdate', async (oldEmoji: any, emoji: any) => {
    if (!emoji?.guild) return;
    const config = await getGuardConfig(emoji.guild.id);
    if (!config.emojiGuardEnabled) return;
    const actor = await getActor(emoji.guild, AuditLogEvent.EmojiUpdate);
    await blocked(emoji.guild, actor, config, 'Yetkisiz emoji değişikliği', async () => {
      if (oldEmoji.name !== emoji.name) await emoji.setName(oldEmoji.name).catch(() => {});
    });
  });
}

async function checkUrlGuard(message: Message, config: any) {
  const matches = message.content.match(/https?:\/\/[^\s]+/gi);
  if (!matches?.length) return;

  const allowed = ['discord.gg', 'discord.com', 'discordapp.com', 'micup.gg', 'media.micup.gg'];
  if (matches.some(url => allowed.some(domain => url.includes(domain)))) return;

  await message.delete().catch(() => {});
  await (message.channel as any).send({ content: `🔗 ${message.author} sunucuda link paylaşımı yasaktır.` }).catch(() => {});
}

async function checkSpam(message: Message, config: any) {
  const key = `${message.guildId}:${message.author.id}`;
  const messages = spamMessages.get(key) || [];
  messages.push(message);

  const windowMs = config.antiSpamWindow * 1000;
  const now = Date.now();
  const fresh = messages.filter(msg => now - msg.createdTimestamp <= windowMs);
  spamMessages.set(key, fresh);

  if (fresh.length <= config.antiSpamThreshold) return;

  await message.delete().catch(() => {});
  await (message.channel as any).send({ content: `📨 ${message.author} spam yapıyor!` }).catch(() => {});

  if (config.punishment === 'mute') await message.member?.timeout(config.antiSpamWindow * 1000, 'Spam').catch(() => {});
  else if (config.punishment === 'ban') await message.member?.ban({ reason: 'Spam' }).catch(() => {});
  else if (config.punishment === 'kick') await message.member?.kick('Spam').catch(() => {});

  spamMessages.set(key, []);
}

async function checkRaid(member: any, config: any) {
  const accountAgeDays = (Date.now() - member.user.createdTimestamp) / 86_400_000;
  if (accountAgeDays >= config.raidMinAccountAge) return;

  const key = member.guild.id;
  const now = Date.now();
  let tracker = raidAttempts.get(key);
  if (!tracker || tracker.expires < now) tracker = { count: 0, expires: now + config.antiRaidWindow * 1000 };
  tracker.count += 1;
  raidAttempts.set(key, tracker);

  await sendLog(member.guild, member.guild.id, 'security', logEmbed({
    title: 'Şüpheli Hesap Tespit Edildi',
    description: `${member.user?.tag || member.id} adlı hesap raid koruması tarafından işaretlendi.`,
    fields: [
      { name: 'Hesap Yaşı', value: `${accountAgeDays.toFixed(1)} gün`, inline: true },
      { name: 'Eşik', value: `${config.raidMinAccountAge} gün`, inline: true },
      { name: 'İşlem', value: 'Kick', inline: true }
    ],
    avatar: member.user?.displayAvatarURL?.({ size: 128 })
  }, 'security'));

  await member.kick('Hesap yaşı çok düşük (raid koruması)').catch(() => {});

  if (tracker.count >= config.antiRaidThreshold) {
    for (const [, m] of member.guild.members.cache) {
      if (m.user.bot) continue;
      const age = (Date.now() - m.user.createdTimestamp) / 86_400_000;
      if (age < config.raidMinAccountAge) await m.kick('Raid koruması (toplu hesap)').catch(() => {});
    }
    raidAttempts.set(key, { count: 0, expires: now + config.antiRaidWindow * 1000 });

    await sendLog(member.guild, member.guild.id, 'security', logEmbed({
      title: 'Raid Koruması Tetiklendi',
      description: `Kısa sürede ${tracker.count} şüpheli hesap katıldı; toplu temizlik yapıldı.`,
      fields: [{ name: 'Eşik', value: String(config.antiRaidThreshold), inline: true }]
    }, 'security'));
  }
}
