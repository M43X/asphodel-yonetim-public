/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, GuildMember, PartialGuildMember } from 'discord.js';
import { prisma } from '../../database/prisma';
import { logEmbed, sendLog } from '../utils/log-router';

export function setupMemberLogging(client: Client) {
  client.on('guildMemberAdd', async (member: GuildMember) => {
    try {
      const autoRole = await prisma.guild.findUnique({
        where: { guildId: member.guild.id },
        select: { autoRole: true }
      });

      if (autoRole?.autoRole) {
        const role = member.guild.roles.cache.get(autoRole.autoRole);
        if (role) await member.roles.add(role).catch(() => {});
      }

      await prisma.memberLog.create({
        data: {
          guildId: member.guild.id,
          userId: member.id,
          userName: member.user.tag,
          action: 'join'
        }
      });

      await sendLog(member.guild, member.guild.id, 'joinleave', logEmbed({
        title: 'Üye Katıldı',
        description: `${member.user} sunucuya katıldı.`,
        fields: [
          { name: 'Üye', value: `${member.user.tag} (\`${member.id}\`)`, inline: true },
          { name: 'Hesap Oluşturulma', value: new Date(member.user.createdTimestamp).toLocaleDateString('tr-TR'), inline: true }
        ],
        avatar: member.user.displayAvatarURL({ size: 128 })
      }, 'joinleave'));
    } catch (error: any) {
      console.error('Üye giriş log hatası:', error);
    }
  });

  client.on('guildMemberRemove', async (member: GuildMember | PartialGuildMember) => {
    try {
      const userId = member.id;
      const userName = 'user' in member ? member.user.tag : userId;

      await prisma.memberLog.create({
        data: {
          guildId: member.guild.id,
          userId,
          userName,
          action: 'leave'
        }
      });

      await sendLog(member.guild, member.guild.id, 'joinleave', logEmbed({
        title: 'Üye Ayrıldı',
        description: `${userName} sunucudan ayrıldı.`,
        fields: [
          { name: 'Üye', value: `${userName} (\`${userId}\`)`, inline: true },
          { name: 'Roller', value: 'roles' in member && member.roles?.cache?.size ? member.roles.cache.map((r: any) => r.name).join(', ').slice(0, 300) : '-', inline: false }
        ]
      }, 'joinleave'));
    } catch (error: any) {
      console.error('Üye çıkış log hatası:', error);
    }
  });
}
