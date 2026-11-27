/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, VoiceState } from 'discord.js';
import { prisma } from '../../database/prisma';
import { handleVoiceStateForRooms } from '../rooms/service';
import { handleVoiceStateIdle } from '../music/player';
import { formatDuration } from '../utils/helpers';
import { logEmbed, sendLog } from '../utils/log-router';

type Session = { logId: string; joinedAt: number };
const sessions = new Map<string, Session>();

export function setupVoiceEvents(client: Client) {
  client.on('voiceStateUpdate', async (oldState: VoiceState, newState: VoiceState) => {
    try {
      await trackVoice(oldState, newState);
    } catch (e) {
      console.error('Ses takibi hatası:', e);
    }
    try {
      await handleVoiceStateForRooms(oldState, newState);
    } catch (e) {
      console.error('Özel oda ses olayı hatası:', e);
    }
    try {
      const guild = newState.guild;
      const botChannelId = guild.members.me?.voice.channelId;
      if (botChannelId && (oldState.channelId === botChannelId || newState.channelId === botChannelId)) {
        const ch = guild.channels.cache.get(botChannelId) as any;
        const humanCount = ch?.members ? ch.members.filter((m: any) => !m.user.bot).size : 0;
        handleVoiceStateIdle(guild.id, humanCount);
      }
    } catch (e) {
      console.error('Müzik otomatik ayrılma hatası:', e);
    }
  });
}

async function trackVoice(oldState: VoiceState, newState: VoiceState) {
  const guildId = newState.guild.id;
  const member = newState.member || oldState.member;
  const userId = member?.id;
  if (!userId || member?.user?.bot) return;

  const key = `${guildId}:${userId}`;
  const current = sessions.get(key);
  const switched = oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId;
  const left = oldState.channelId && !newState.channelId;

  if ((left || switched) && current) {
    const oldChannel = oldState.channel || await oldState.guild.channels.fetch(oldState.channelId!).catch(() => null);
    await closeSession(key, current, userId, oldState.guild, oldState.channelId!, (oldChannel as any)?.name);
  }

  if (newState.channel && (!oldState.channelId || switched)) {
    const joinedAt = Date.now();
    const log = await prisma.voiceLog.create({
      data: {
        guildId,
        userId,
        userName: member.user.tag,
        channelId: newState.channel.id,
        channelName: newState.channel.name,
        joinedAt: new Date(joinedAt).toISOString()
      }
    });
    sessions.set(key, { logId: log.id, joinedAt });

    await sendLog(newState.guild, guildId, 'voice', logEmbed({
      title: 'Ses Kanalına Katıldı',
      description: `${member.user.tag} ses kanalına katıldı.`,
      fields: [
        { name: 'Üye', value: `<@${userId}> (\`${userId}\`)`, inline: true },
        { name: 'Kanal', value: `${newState.channel.name} (\`${newState.channel.id}\`)`, inline: true }
      ],
      avatar: member.user.displayAvatarURL?.({ size: 128 })
    }, 'voice'));
  }
}

async function closeSession(key: string, session: Session, userId: string, guild?: any, channelId?: string, channelName?: string) {
  sessions.delete(key);
  const [guildId] = key.split(':');
  const duration = Math.max(0, Math.floor((Date.now() - session.joinedAt) / 1000));

  await prisma.voiceLog.update({
    where: { id: session.logId },
    data: { leftAt: new Date().toISOString(), duration }
  });

  await prisma.userLevel.upsert({
    where: { guildId_userId: { guildId, userId } },
    update: { voiceTime: { increment: duration } },
    create: { guildId, userId, userName: userId, voiceTime: duration }
  });

  if (guild) {
    await sendLog(guild, guildId, 'voice', logEmbed({
      title: 'Ses Kanalından Ayrıldı',
      description: `<@${userId}> ses kanalından ayrıldı.`,
      fields: [
        { name: 'Kanal', value: channelName ? `${channelName} (\`${channelId}\`)` : `\`${channelId || '-'}\``, inline: true },
        { name: 'Süre', value: formatDuration(duration * 1000), inline: true }
      ]
    }, 'voice'));
  }
}

/** Bot yeniden başladığında yarım kalmış oturumları kapatır. */
export async function closeStaleVoiceLogs() {
  try {
    const stale = await prisma.voiceLog.findMany({ where: { leftAt: null } });
    for (const row of stale) {
      await prisma.voiceLog.update({
        where: { id: row.id },
        data: { leftAt: new Date().toISOString(), duration: 0 }
      });
    }
    if (stale.length) console.log(`🧹 ${stale.length} yarım kalmış ses kaydı kapatıldı.`);
  } catch (e) {
    console.error('Ses kaydı temizleme hatası:', e);
  }
}
