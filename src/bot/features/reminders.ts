/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';

function parseDuration(input: string): number | null {
  const s = (input || '').trim().toLowerCase();
  const m = s.match(/^(\d+)\s*(s|sn|saniye|m|dk|dakika|h|sa|saat|d|g|gün|gun)$/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  const u = m[2];
  if (n <= 0) return null;
  if (['s','sn','saniye'].includes(u)) return n * 1000;
  if (['m','dk','dakika'].includes(u)) return n * 60_000;
  if (['h','sa','saat'].includes(u)) return n * 3_600_000;
  if (['d','g','gün','gun'].includes(u)) return n * 86_400_000;
  return null;
}

function fmtRemaining(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d}g`);
  if (h) parts.push(`${h}sa`);
  if (m) parts.push(`${m}dk`);
  if (s || !parts.length) parts.push(`${s}sn`);
  return parts.join(' ');
}

async function deliver(client: Client, r: any) {
  try {
    const embed = new EmbedBuilder()
      .setTitle('⏰ Hatırlatma')
      .setDescription(r.content || 'Hatırlatma zamanı!')
      .setColor(0x3498DB)
      .setFooter({ text: `Hatırlatıcı ID: ${r.id.slice(0, 8)}` });
    if (r.dm) {
      const user = await client.users.fetch(r.userId).catch(() => null);
      if (user) await user.send({ embeds: [embed] }).catch(() => {});
    } else {
      const guild = r.guildId ? await client.guilds.fetch(r.guildId).catch(() => null) : null;
      const ch = guild ? await guild.channels.fetch(r.channelId).catch(() => null) : await client.channels.fetch(r.channelId).catch(() => null);
      if (ch && (ch as any).isTextBased?.()) {
        await (ch as any).send({ content: `<@${r.userId}>`, embeds: [embed] }).catch(() => {});
      } else {
        const user = await client.users.fetch(r.userId).catch(() => null);
        if (user) await user.send({ embeds: [embed] }).catch(() => {});
      }
    }
  } catch {}
  await (prisma as any).reminder.update({ where: { id: r.id }, data: { delivered: true } }).catch(() => {});
}

export function setupReminders(client: Client) {
  const tick = async () => {
    const now = new Date().toISOString();
    const due = await (prisma as any).reminder.findMany({ where: { delivered: false, remindAt: { lte: now } }, take: 25 }).catch(() => []);
    for (const r of due) await deliver(client, r);
  };
  setInterval(() => { tick().catch(() => {}); }, 30_000);
  let readyTicked = false;
  const onReady = () => {
    if (readyTicked) return;
    readyTicked = true;
    tick().catch(() => {});
  };
  client.once('clientReady', onReady);
}

export const hatirlat = {
  name: 'hatırlat',
  description: 'Belirli bir süre sonra hatırlatma oluşturur',
  usage: '.hatırlat <süre> <mesaj> (örn: .hatırlat 10dk Toplantı) [--dm]',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const timeStr = args[0];
    const dm = args.includes('--dm');
    const content = args.slice(1).filter(a => a !== '--dm').join(' ').trim();
    const ms = parseDuration(timeStr || '');
    if (!ms || !content) {
      return message.reply('Kullanım: `.hatırlat <süre> <mesaj>` (süre: 30s, 10dk, 2sa, 1g). DM için sona `--dm` ekleyin.');
    }
    if (ms < 10_000 || ms > 30 * 86_400_000) {
      return message.reply('Süre 10 saniye ile 30 gün arasında olmalıdır.');
    }
    const remindAt = new Date(Date.now() + ms).toISOString();
    const rec = await (prisma as any).reminder.create({
      data: {
        guildId: message.guildId || null,
        channelId: message.channelId,
        userId: message.author.id,
        userName: message.author.tag,
        content: content.slice(0, 1000),
        remindAt,
        createdAt: new Date().toISOString(),
        dm
      }
    });
    const embed = new EmbedBuilder()
      .setTitle('⏰ Hatırlatıcı Kuruldu')
      .setColor(0x2ECC71)
      .setDescription(content.slice(0, 1000))
      .addFields(
        { name: 'Süre', value: fmtRemaining(ms), inline: true },
        { name: 'Zaman', value: `<t:${Math.floor((Date.now() + ms) / 1000)}:F>`, inline: true },
        { name: 'Teslim', value: dm ? 'DM' : 'Bu kanal', inline: true }
      )
      .setFooter({ text: `ID: ${rec.id.slice(0, 8)}` });
    await message.reply({ embeds: [embed] });
  }
};

export const hatirlaticilarim = {
  name: 'hatırlatıcılarım',
  description: 'Bekleyen hatırlatıcılarını listeler',
  usage: '.hatırlatıcılarım',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const list = await (prisma as any).reminder.findMany({
      where: { userId: message.author.id, delivered: false },
      orderBy: { remindAt: 'asc' },
      take: 10
    });
    if (!list.length) return message.reply('Bekleyen hatırlatıcın yok.');
    const lines = list.map((r: any, i: number) => `${i + 1}. \`${r.id.slice(0,8)}\` • <t:${Math.floor(Date.parse(r.remindAt)/1000)}:R> • ${String(r.content).slice(0,60)}`);
    const embed = new EmbedBuilder().setTitle('⏰ Hatırlatıcıların').setDescription(lines.join('\n')).setColor(0x3498DB);
    await message.reply({ embeds: [embed] });
  }
};
