/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { prisma } from '../../database/prisma';
import { TextChannel, WebhookClient } from 'discord.js';

const guildCache = new Map<string, { data: any; expires: number }>();
const CACHE_TTL = 30_000;

export async function ensureGuild(guildId: string, guildName: string) {
  const guild = await prisma.guild.upsert({
    where: { guildId },
    update: { name: guildName },
    create: {
      guildId,
      name: guildName,
      prefix: '.',
    }
  });
  guildCache.set(guildId, { data: guild, expires: Date.now() + CACHE_TTL });
  return guild;
}

/** Panelden veya komutlarla değiştirilebilen sunucu ayarları (30 sn cache). */
export async function getGuildSettings(guildId: string): Promise<any> {
  const cached = guildCache.get(guildId);
  if (cached && cached.expires > Date.now()) return cached.data;

  let guild = await prisma.guild.findUnique({ where: { guildId } });
  if (!guild) guild = await ensureGuild(guildId, guildId);

  guildCache.set(guildId, { data: guild, expires: Date.now() + CACHE_TTL });
  return guild;
}

export function clearGuildSettingsCache(guildId?: string) {
  if (guildId) guildCache.delete(guildId);
  else guildCache.clear();
}

export async function getGuildLogChannel(guildId: string): Promise<string | null> {
  const guild = await getGuildSettings(guildId);
  return guild?.logChannel || null;
}

export async function logCommand(message: any, commandName: string, args: string[], success: boolean, error?: string) {
  try {
    await prisma.commandLog.create({
      data: {
        guildId: message.guildId,
        userId: message.author.id,
        userName: message.author.tag,
        commandName,
        args: args.join(' ').slice(0, 1000),
        success,
        error: error || null,
      }
    });
  } catch (e) {
    console.error('Log error:', e);
  }
}

type LogOptions = {
  /** Belirli bir kanala gönder (örn. rol log kanalı). */
  channelId?: string | null;
  /** Özel görünüm (webhook) kullanılsın mı? Varsayılan: true */
  useCustomAppearance?: boolean;
};

/**
 * Ayarlanan log kanalına mesaj gönderir.
 * - Özel log görünümü (isim/avatar) ayarlıysa webhook ile gönderir.
 * - channelId verilirse o kanala gönderir (rol-log gibi).
 */
export async function sendToLogChannel(guild: any, guildId: string, payload: any, opts: LogOptions = {}) {
  try {
    const settings = await getGuildSettings(guildId);
    const channelId = opts.channelId || settings?.logChannel || null;
    if (!channelId || !guild) return;

    const channel = guild.channels?.cache?.get(channelId) || await guild.channels?.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) return;

    const useCustom = opts.useCustomAppearance !== false;
    const hasCustom = useCustom && (settings?.logDisplayName || settings?.logDisplayAvatar);

    if (hasCustom) {
      try {
        const hook = await ensureLogWebhook(guild, guildId, channel as TextChannel, settings);
        if (hook) {
          const body: any = typeof payload === 'string' ? { content: payload } : { ...payload };
          if (settings.logDisplayName) body.username = settings.logDisplayName.slice(0, 80);
          if (settings.logDisplayAvatar) body.avatarURL = settings.logDisplayAvatar;
          // Webhook embed/content uyumu
          await hook.send(body);
          return;
        }
      } catch (e) {
        console.error('Webhook log hatası, normal gönderime düşülüyor:', e);
      }
    }

    await (channel as any).send(payload);
  } catch (e) {
    console.error('Log kanalı hatası:', e);
  }
}

/** Log kanalı için webhook oluşturur veya mevcut olanı döndürür. */
async function ensureLogWebhook(guild: any, guildId: string, channel: TextChannel, settings: any): Promise<WebhookClient | null> {
  // Kayıtlı webhook varsa dene
  if (settings.logWebhookId && settings.logWebhookToken) {
    try {
      return new WebhookClient({ id: settings.logWebhookId, token: settings.logWebhookToken });
    } catch { /* yeniden oluştur */ }
  }

  try {
    const me = guild.members?.me;
    if (!me?.permissionsIn(channel).has('ManageWebhooks')) return null;

    const hooks = await channel.fetchWebhooks().catch(() => null);
    let hook = hooks?.find((w: any) => w.owner?.id === me.id && w.name === 'ASPHODEL-Log');

    if (!hook) {
      hook = await channel.createWebhook({ name: 'ASPHODEL-Log', reason: 'Özel log görünümü' }).catch(() => null);
    }
    if (!hook?.id || !hook?.token) return null;

    await prisma.guild.update({
      where: { guildId },
      data: { logWebhookId: hook.id, logWebhookToken: hook.token }
    }).catch(() => {});
    clearGuildSettingsCache(guildId);

    return new WebhookClient({ id: hook.id, token: hook.token });
  } catch (e) {
    console.error('Webhook oluşturma hatası:', e);
    return null;
  }
}

export function hasPermission(member: any, permissions: string[]): boolean {
  return permissions.every(perm => member.permissions.has(perm));
}

export function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
  return num.toString();
}

export function generateReferralCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

/** Milisaniye farkını insan okunur hale getirir. */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}g`);
  if (hours) parts.push(`${hours}s`);
  if (minutes) parts.push(`${minutes}dk`);
  if (secs || parts.length === 0) parts.push(`${secs}sn`);
  return parts.join(' ');
}

/** Tarih/saat bilgisini Türkçe göreli/okunur stringe çevirir. */
export function formatTimestamp(value?: string | null): string {
  if (!value) return 'Bilinmiyor';
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return value;
  return `<t:${Math.floor(ms / 1000)}:F> (<t:${Math.floor(ms / 1000)}:R>)`;
}

/**
 * Etiket (<@id> / <@!id>) veya düz ID'den guild member çözümler.
 * message.mentions.members önbelleğe bağlı olduğu için önce kullanıcı ID'sini alıp
 * REST üzerinden fetch ediyoruz; böylece önbellek boş olsa da çalışır.
 */
export async function resolveGuildMember(message: any, args: string[]): Promise<any | null> {
  const raw = (args[0] || '').trim();
  const mentionId =
    message.mentions?.users?.first()?.id ||
    message.mentions?.members?.first()?.id ||
    /^<@!?(\d{15,20})>$/.exec(raw)?.[1] ||
    (/^\d{15,20}$/.test(raw) ? raw : null);

  if (!mentionId) return null;
  return message.guild?.members.fetch(mentionId).catch(() => null) ?? null;
}
