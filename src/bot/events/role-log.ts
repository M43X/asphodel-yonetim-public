/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, GuildMember, PartialGuildMember, Role, AuditLogEvent } from 'discord.js';
import { prisma } from '../../database/prisma';
import { logEmbed, sendLog } from '../utils/log-router';

export function setupRoleLogging(client: Client) {
  client.on('guildMemberUpdate', async (oldMember: GuildMember | PartialGuildMember, newMember: GuildMember) => {
    try {
      const oldRoles = oldMember.roles.cache;
      const newRoles = newMember.roles.cache;

      const added = newRoles.filter(r => !oldRoles.has(r.id) && r.id !== newMember.guild.id);
      const removed = oldRoles.filter(r => !newRoles.has(r.id) && r.id !== newMember.guild.id);

      if (added.size === 0 && removed.size === 0) return;

      for (const role of added.values()) {
        await logRoleChange(newMember, role, 'add');
      }
      for (const role of removed.values()) {
        await logRoleChange(newMember, role, 'remove');
      }
    } catch (error) {
      console.error('Rol güncelleme log hatası:', error);
    }
  });
}

async function findModerator(guild: any, targetId: string, roleId: string, action: 'add' | 'remove'): Promise<{ id: string; tag: string } | null> {
  try {
    const type = AuditLogEvent.MemberRoleUpdate;
    const logs = await guild.fetchAuditLogs({ type, limit: 6 }).catch(() => null);
    if (!logs) return null;
    const entry = logs.entries.find((e: any) => {
      if (e.target?.id !== targetId) return false;
      const key = action === 'add' ? '$add' : '$remove';
      const changes: any[] = e.changes || [];
      return changes.some(c => c.key === key && Array.isArray(c.new) && c.new.some((r: any) => r.id === roleId));
    });
    if (entry?.executor) return { id: entry.executor.id, tag: entry.executor.tag || entry.executor.id };
  } catch { /* ignore */ }
  return null;
}

async function logRoleChange(member: GuildMember, role: Role, action: 'add' | 'remove') {
  try {
    const moderator = await findModerator(member.guild, member.id, role.id, action);

    await prisma.roleLog.create({
      data: {
        guildId: member.guild.id,
        roleId: role.id,
        roleName: role.name,
        action,
        userId: member.id,
        userName: member.user.tag,
        moderatorId: moderator?.id || null,
        moderator: moderator?.tag || null,
      }
    });

    const verb = action === 'add' ? 'verildi' : 'alındı';
    await sendLog(member.guild, member.guild.id, 'role', logEmbed({
      title: `Rol ${action === 'add' ? 'Verildi' : 'Alındı'}`,
      description: `<@${member.id}> (${member.user.tag}) adlı üyeye rol ${verb}.`,
      fields: [
        { name: 'Rol', value: `<@&${role.id}> (${role.name})`, inline: true },
        { name: 'Üye', value: `${member.user.tag} (\`${member.id}\`)`, inline: true },
        { name: 'Yetkili', value: moderator ? `${moderator.tag} (<@${moderator.id}>)` : 'Bilinmiyor', inline: false }
      ],
      avatar: member.user.displayAvatarURL?.({ size: 128 })
    }, 'role'));
  } catch (error: any) {
    console.error('Rol log hatası:', error);
  }
}
