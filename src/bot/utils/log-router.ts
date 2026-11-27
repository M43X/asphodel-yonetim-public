/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';
import { getGuildSettings, sendToLogChannel } from './helpers';

/**
 * Discord log türleri ve varsayılan görünümleri.
 * Kanal eşlemesi: LogChannel tablosu → türün eski özel ayarı → Guild.logChannel
 */
export const LOG_TYPES = [
  { key: 'security',   label: 'Güvenlik',        emoji: '🔐', color: 0xE74C3C, channel: 'güvenlik-discord' },
  { key: 'level',      label: 'Seviye',          emoji: '📈', color: 0x2ECC71, channel: 'seviye-log' },
  { key: 'joinleave',  label: 'Giriş / Çıkış',   emoji: '👋', color: 0x3498DB, channel: 'giriş-çıkış-log' },
  { key: 'message',    label: 'Mesaj',           emoji: '✉️', color: 0x5865F2, channel: 'mesaj-log' },
  { key: 'name',       label: 'İsim Değişikliği', emoji: '🏷️', color: 0x9B59B6, channel: 'isim-log' },
  { key: 'ban',        label: 'Ban',             emoji: '🔨', color: 0xED4245, channel: 'ban-log' },
  { key: 'kick',       label: 'Kick',            emoji: '👢', color: 0xE67E22, channel: 'kick-log' },
  { key: 'jail',       label: 'Jail',            emoji: '⛓️', color: 0x607D8B, channel: 'jail-log' },
  { key: 'ticket',     label: 'Talep',           emoji: '🎫', color: 0x1ABC9C, channel: 'talep-log' },
  { key: 'punish',     label: 'Ceza',            emoji: '⚠️', color: 0xF39C12, channel: 'ceza-log' },
  { key: 'mod',        label: 'Moderasyon',      emoji: '🛡️', color: 0x95A5A6, channel: 'mod-log' },
  { key: 'protection', label: 'Koruma',          emoji: '🚧', color: 0xC0392B, channel: 'koruma-log' },
  { key: 'invite',     label: 'Davet',           emoji: '📨', color: 0x8E44AD, channel: 'davet-log' },
  { key: 'voice',      label: 'Ses',             emoji: '🔊', color: 0x00CED1, channel: 'ses-log' },
  { key: 'emoji',      label: 'Emoji',           emoji: '😀', color: 0xF1C40F, channel: 'emoji-log' },
  { key: 'role',       label: 'Rol',             emoji: '🎭', color: 0xC084FC, channel: 'rol-log' },
  { key: 'reaction',   label: 'Tepki',           emoji: '💬', color: 0x7289DA, channel: 'tepki-log' },
] as const;

export type LogType = typeof LOG_TYPES[number]['key'];

const typeCache = new Map<string, { data: Record<string, string | null>; expires: number }>();
const CACHE_TTL = 30_000;

export function getLogMeta(type: string) {
  return LOG_TYPES.find(t => t.key === type) || LOG_TYPES[10]; // bilinmeyen tür -> mod
}

async function legacyChannel(guildId: string, type: string, settings: any): Promise<string | null> {
  try {
    if (type === 'role') return settings?.roleLogChannel || null;
    if (type === 'level') return (await (prisma as any).levelConfig.findUnique({ where: { guildId } }))?.logChannelId || null;
    if (type === 'invite') return (await (prisma as any).inviteTrackerConfig.findUnique({ where: { guildId } }))?.logChannelId || null;
    if (type === 'security' || type === 'protection') {
      return (await (prisma as any).accountGuardConfig.findUnique({ where: { guildId } }))?.logChannelId || null;
    }
    if (type === 'punish') return (await (prisma as any).warnConfig.findUnique({ where: { guildId } }))?.logChannelId || null;
  } catch { /* eski ayar okunamadıysa genel kanala düş */ }
  return null;
}

/** Panelde tanımlı tür kanallarını 30 sn önbellekle okur. */
async function channelsOf(guildId: string): Promise<Record<string, string | null>> {
  const cached = typeCache.get(guildId);
  if (cached && cached.expires > Date.now()) return cached.data;

  let data: Record<string, string | null> = {};
  try {
    const rows = await (prisma as any).logChannel.findMany({ where: { guildId } });
    for (const row of rows) {
      if (row.enabled && row.channelId) data[row.type] = row.channelId;
    }
  } catch { /* tablo yoksa genel kanal kullanılır */ }
  typeCache.set(guildId, { data, expires: Date.now() + CACHE_TTL });
  return data;
}

/** Tepki loglarının kendi log kanallarında döngü yapmasını engeller. */
export async function isLogChannel(guildId: string, channelId: string): Promise<boolean> {
  try {
    const results = await Promise.all(LOG_TYPES.map(t => resolveLogChannel(guildId, t.key)));
    return results.some(id => id === channelId);
  } catch {
    return false;
  }
}

export function clearLogChannelCache(guildId?: string) {
  if (guildId) typeCache.delete(guildId);
  else typeCache.clear();
}

/** Bir log türünün hedef kanal ID'sini çözümler. */
export async function resolveLogChannel(guildId: string, type: string): Promise<string | null> {
  try {
    const settings = await getGuildSettings(guildId);
    const map = await channelsOf(guildId);
    return map[type] || await legacyChannel(guildId, type, settings) || settings?.logChannel || null;
  } catch {
    return null;
  }
}

export type LogEmbedOptions = {
  title: string;
  description?: string | null;
  fields?: Array<{ name: string; value: any; inline?: boolean }>;
  color?: number;
  avatar?: string | null;
  footer?: string;
};

/** Proje genelinde kullanılan standart log embed'i. */
export function logEmbed(options: LogEmbedOptions, type?: string): EmbedBuilder {
  const meta = getLogMeta(type || 'mod');
  const embed = new EmbedBuilder()
    .setTitle(`${meta.emoji} ${options.title}`)
    .setColor(options.color ?? meta.color)
    .setTimestamp();

  if (options.description) embed.setDescription(String(options.description).slice(0, 4000));
  if (options.fields?.length) {
    embed.addFields(options.fields.slice(0, 24).map(f => ({
      name: String(f.name).slice(0, 250) || '•',
      value: String(f.value ?? '-').slice(0, 1000) || '-',
      inline: f.inline !== false
    })));
  }
  if (options.avatar) embed.setThumbnail(options.avatar);
  embed.setFooter({ text: options.footer ? `${meta.label} • ${options.footer}` : `${meta.label} Log` });
  return embed;
}

/** Embedd'i doğru kanala gönderir. Tek bir çağrı = tek log mesajı. */
export async function sendLog(
  guild: any,
  guildId: string,
  type: string,
  embed: EmbedBuilder | EmbedBuilder[],
  extra: Record<string, any> = {}
): Promise<boolean> {
  try {
    const channelId = await resolveLogChannel(guildId, type);
    if (!channelId) return false;
    const settings = await getGuildSettings(guildId);
    // Webhook guild'in varsayılan kanalına bağlıdır; özel kanala webhook ile gönderim yapılmaz.
    await sendToLogChannel(guild, guildId, { ...extra, embeds: Array.isArray(embed) ? embed : [embed] }, {
      channelId,
      useCustomAppearance: channelId === settings?.logChannel
    });
    return true;
  } catch (e) {
    console.error(`Log gönderim hatası (${type}):`, e);
    return false;
  }
}

/** Ceza logları için kısayol (warn, timeout, vb.). */
export async function logPunishment(
  guild: any,
  guildId: string,
  data: { action: string; userId: string; userName: string; moderator?: string | null; reason?: string | null; duration?: string | null }
): Promise<void> {
  await sendLog(guild, guildId, 'punish', logEmbed({
    title: data.action,
    description: `<@${data.userId}> (${data.userName}) için ceza uygulandı.`,
    fields: [
      { name: 'Üye', value: `${data.userName} (\`${data.userId}\`)`, inline: true },
      { name: 'Yetkili', value: data.moderator || 'Sistem', inline: true },
      { name: 'Sebep', value: short(data.reason || '-', 600), inline: false },
      ...(data.duration ? [{ name: 'Süre', value: data.duration, inline: true }] : [])
    ]
  }, 'punish'));
}

/** Kısa, tek satırlık alan metni. */
export function short(value: any, length = 180): string {
  const text = String(value ?? '-').replace(/\s+/g, ' ').trim();
  return text.length > length ? text.slice(0, length) + '…' : (text || '-');
}

const seenAudit = new Map<string, number>();
const AUDIT_TTL = 30_000;

/** Denetim kaydından işlemi yapanı + sebebi bulur (15 sn, tek kullanım). */
export async function auditActor(
  guild: any,
  auditType: number,
  targetId?: string | null
): Promise<{ id: string; tag: string; reason: string | null } | null> {
  try {
    const logs = await guild.fetchAuditLogs({ type: auditType, limit: 8 }).catch(() => null);
    if (!logs) return null;
    const now = Date.now();
    for (const [k, t] of seenAudit) if (t < now - AUDIT_TTL) seenAudit.delete(k);

    const entry = logs.entries.find((e: any) => {
      if (now - e.createdTimestamp > 15_000) return false;
      if (targetId && e.target?.id && e.target.id !== targetId) return false;
      if (e.executor?.bot) return false;
      const key = `${guild.id}:${e.id}`;
      if (seenAudit.has(key)) return false;
      return true;
    }) as any;
    if (!entry?.executor) return null;

    seenAudit.set(`${guild.id}:${entry.id}`, now);
    return {
      id: entry.executor.id,
      tag: entry.executor.tag || entry.executor.username || entry.executor.id,
      reason: entry.reason || null
    };
  } catch {
    return null;
  }
}
