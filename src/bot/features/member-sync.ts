/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Guild, GuildMember } from 'discord.js';
import { prisma } from '../../database/prisma';
import { ensureGuild } from '../utils/helpers';

const SYNC_INTERVAL_MS = 10 * 60 * 1000;

async function upsertMember(member: GuildMember): Promise<void> {
  const guildId = member.guild.id;
  const now = new Date().toISOString();
  const joinedAt = member.joinedAt ? member.joinedAt.toISOString() : null;
  await (prisma as any).guildMember.upsert({
    where: { guildId_userId: { guildId, userId: member.id } },
    update: { userName: member.user.tag, isBot: member.user.bot, joinedAt, syncedAt: now },
    create: { guildId, userId: member.id, userName: member.user.tag, isBot: member.user.bot, joinedAt, syncedAt: now }
  });
}

async function syncGuild(guild: Guild): Promise<void> {
  try {
    await ensureGuild(guild.id, guild.name);
    const members = await guild.members.fetch();
    const now = new Date().toISOString();

    for (const [, member] of members) {
      const joinedAt = member.joinedAt ? member.joinedAt.toISOString() : null;
      await (prisma as any).guildMember.upsert({
        where: { guildId_userId: { guildId: guild.id, userId: member.id } },
        update: { userName: member.user.tag, isBot: member.user.bot, joinedAt, syncedAt: now },
        create: { guildId: guild.id, userId: member.id, userName: member.user.tag, isBot: member.user.bot, joinedAt, syncedAt: now }
      });
    }

    // Sunucudan ayrılanları tablodan kaldır.
    const ids = Array.from(members.keys());
    await (prisma as any).guildMember.deleteMany({
      where: { guildId: guild.id, userId: { notIn: ids } }
    });
    console.log(`[UYE-SENKRON] ${guild.name}: ${ids.length} uye senkronize edildi.`);
  } catch (error: any) {
    console.error(`[UYE-SENKRON] ${guild.name} hatasi: ${String(error?.message || error).slice(0, 200)}`);
  }
}

async function syncAll(client: Client): Promise<void> {
  for (const [, guild] of client.guilds.cache) await syncGuild(guild);
}

/** Gateway'den tüm sunucu üyelerini çeker, DB ve panele yansıtır. */
export function setupMemberSync(client: Client): void {
  client.once('clientReady', () => { void syncAll(client); });
  setInterval(() => { void syncAll(client); }, SYNC_INTERVAL_MS).unref();

  client.on('guildMemberAdd', (member) => { void upsertMember(member).catch(() => {}); });
  client.on('guildMemberUpdate', (_oldMember, newMember) => { void upsertMember(newMember).catch(() => {}); });
  client.on('guildMemberRemove', (member) => {
    void (prisma as any).guildMember.deleteMany({
      where: { guildId: member.guild.id, userId: member.id }
    }).catch(() => {});
  });
}
