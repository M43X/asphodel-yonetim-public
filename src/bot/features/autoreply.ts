/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../database/prisma';

/**
 * Oto cevap sistemi — kurallar VE ayarlar yalnızca web panelinden yönetilir.
 * Discord tarafında bu sistemi açan/kapatan veya kural ekleyen bir komut yoktur.
 *
 * Performans: config+kurallar kısa süreli bellekte tutulur (panel değişiklikleri ~15 sn içinde yansır).
 */

const MATCH_TYPES = ['contains', 'exact', 'startsWith', 'endsWith', 'regex'];
const CACHE_TTL_MS = 15_000;

// Kural + kullanıcı + kanal bazlı spam koruması (bellek içi, bot yeniden başlayınca sıfırlanır)
const cooldowns = new Map<string, number>();

type CacheEntry = { config: any | null; rules: any[]; expires: number };
const cache = new Map<string, CacheEntry>();

function normalize(text: string): string {
  return text.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/İ/g, 'i');
}

function isMatch(content: string, trigger: string, matchType: string, caseSensitive: boolean): boolean {
  if (!trigger) return false;

  if (matchType === 'regex') {
    try {
      return new RegExp(trigger, caseSensitive ? 'u' : 'iu').test(content);
    } catch {
      return false; // geçersiz regex panelden girilse bile botu çökertmesin
    }
  }

  const text = caseSensitive ? content : normalize(content);
  const needle = caseSensitive ? trigger : normalize(trigger);

  switch (matchType) {
    case 'exact': return text.trim() === needle.trim();
    case 'startsWith': return text.trim().startsWith(needle.trim());
    case 'endsWith': return text.trim().endsWith(needle.trim());
    case 'contains':
    default: return text.includes(needle);
  }
}

function renderResponse(template: string, message: Message, trigger: string, prefix: string): string {
  return template
    .replace(/\{user\}/g, `<@${message.author.id}>`)
    .replace(/\{username\}/g, message.author.username)
    .replace(/\{guild\}/g, message.guild?.name ?? '')
    .replace(/\{prefix\}/g, prefix)
    .replace(/\{trigger\}/g, trigger)
    .replace(/\{message\}/g, message.content)
    .slice(0, 1900); // Discord mesaj limiti
}

function onCooldown(key: string, seconds: number): boolean {
  const now = Date.now();
  const last = cooldowns.get(key);
  if (last !== undefined && now - last < seconds * 1000) return true;
  cooldowns.set(key, now);

  // Eski kayıtları temizle (bellek sızıntısını önler)
  if (cooldowns.size > 500) {
    for (const [k, t] of cooldowns) {
      if (now - t > 3600_000) cooldowns.delete(k);
    }
  }
  return false;
}

async function getCached(guildId: string): Promise<{ config: any | null; rules: any[] }> {
  const now = Date.now();
  const hit = cache.get(guildId);
  if (hit && hit.expires > now) return Promise.resolve({ config: hit.config, rules: hit.rules });

  return (async () => {
    const [config, rules] = await Promise.all([
      prisma.autoReplyConfig.findUnique({ where: { guildId } }).catch(() => null),
      prisma.autoReplyRule.findMany({
        where: { guildId, enabled: true },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
        take: 100
      }).catch(() => [])
    ]);
    cache.set(guildId, { config, rules, expires: Date.now() + CACHE_TTL_MS });
    if (cache.size > 500) {
      for (const [k, v] of cache) if (v.expires < Date.now()) cache.delete(k);
    }
    return { config, rules };
  })();
}

/** Prefix handler tarafından her üye mesajında çağrılır. */
export async function checkAutoReply(message: Message, prefix: string, isCommand: boolean): Promise<boolean> {
  if (!message.guild || message.author.bot || !message.content) return false;

  const { config, rules } = await getCached(message.guildId!);
  if (!config || !config.enabled) return false;
  if (isCommand && config.ignoreCommands) return false;
  if (rules.length === 0) return false;

  const matched = rules.filter(rule => {
    if (rule.channelId && rule.channelId !== message.channelId) return false;
    return isMatch(message.content, rule.trigger, rule.matchType, config.caseSensitive);
  });
  if (matched.length === 0) return false;

  const targets = config.replyAll ? matched : matched.slice(0, 1);
  let replied = false;

  for (const rule of targets) {
    const key = `${rule.id}:${message.author.id}:${message.channelId}`;
    if (onCooldown(key, config.cooldownSeconds ?? 5)) continue;

    const response = renderResponse(rule.response, message, rule.trigger, prefix);
    if (!response.trim()) continue;

    await (message.channel as any).send({
      content: response,
      allowedMentions: { parse: [] } // oto cevaptan @everyone/@here etiketi gitmesin
    }).catch(() => null);

    // kullanım sayacı yanıt gecikmesine eklenmesin
    void prisma.autoReplyRule.update({
      where: { id: rule.id },
      data: { uses: { increment: 1 } }
    }).catch(() => {});

    replied = true;
  }

  return replied;
}
