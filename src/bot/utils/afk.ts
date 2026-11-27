/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../database/prisma';
import { formatDuration } from './helpers';

function durationSince(startedAt: string): number {
  const start = Date.parse(startedAt);
  return Number.isNaN(start) ? 0 : Date.now() - start;
}

export async function getActiveAfk(guildId: string, userId: string) {
  return prisma.afkLog.findFirst({
    where: { guildId, userId, endedAt: null },
    orderBy: { startedAt: 'desc' }
  });
}

export async function setAfk(message: Message, reason: string) {
  const guildId = message.guildId!;
  const userId = message.author.id;

  const existing = await getActiveAfk(guildId, userId);
  if (existing) {
    await prisma.afkLog.update({
      where: { id: existing.id },
      data: { endedAt: new Date().toISOString(), duration: durationSince(existing.startedAt) }
    });
  }

  await prisma.afkLog.create({
    data: {
      guildId,
      userId,
      userName: message.author.tag,
      reason: reason || null,
      startedAt: new Date().toISOString()
    }
  });
}

export async function clearAfk(guildId: string, userId: string) {
  const active = await getActiveAfk(guildId, userId);
  if (!active) return null;

  await prisma.afkLog.update({
    where: { id: active.id },
    data: { endedAt: new Date().toISOString(), duration: durationSince(active.startedAt) }
  });
  return active;
}

/** Mesaj yazan kişi AFK ise durumu kaldırıp bildirir. */
export async function handleAfkReturn(message: Message): Promise<boolean> {
  const active = await clearAfk(message.guildId!, message.author.id);
  if (!active) return false;

  const away = formatDuration(durationSince(active.startedAt));
  await message.reply(`👋 Hoş geldin! ${away} süredir AFK'ydin, durumu kaldırdım.`).catch(() => {});
  return true;
}

/** Etiketlenen AFK kullanıcıları için tek seferlik bilgi mesajı gönderir. */
export async function handleAfkMentions(message: Message) {
  if (message.mentions.users.size === 0) return;

  const lines: string[] = [];
  const seen = new Set<string>();

  for (const user of message.mentions.users.values()) {
    if (user.id === message.author.id || user.bot || seen.has(user.id)) continue;
    seen.add(user.id);

    const afk = await getActiveAfk(message.guildId!, user.id);
    if (afk) {
      lines.push(`💤 **${user.tag}** AFK: ${afk.reason || 'Sebep belirtilmedi'} (${formatDuration(durationSince(afk.startedAt))})`);
    }
  }

  if (lines.length) await message.reply(lines.join('\n')).catch(() => {});
}
