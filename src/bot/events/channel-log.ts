/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client } from 'discord.js';
import { prisma } from '../../database/prisma';
import { logEmbed, sendLog, short } from '../utils/log-router';

export function setupChannelLogging(client: Client) {
  client.on('channelCreate', async (channel: any) => {
    if (!channel.guild) return;
    try {
      await prisma.channelLog.create({
        data: { guildId: channel.guildId, channelId: channel.id, channelName: channel.name, action: 'create' }
      });
      await sendLog(channel.guild, channel.guildId, 'mod', logEmbed({
        title: 'Kanal Oluşturuldu',
        description: `<#${channel.id}> (\`${channel.name}\`) oluşturuldu.`,
        fields: [{ name: 'Tür', value: String(channel.type || '-'), inline: true }]
      }, 'mod'));
    } catch (error: any) {
      console.error('Kanal oluşturma log hatası:', error);
    }
  });

  client.on('channelDelete', async (channel: any) => {
    if (!channel.guild) return;
    try {
      await prisma.channelLog.create({
        data: { guildId: channel.guildId, channelId: channel.id, channelName: channel.name, action: 'delete' }
      });
      await sendLog(channel.guild, channel.guildId, 'mod', logEmbed({
        title: 'Kanal Silindi',
        description: `\`${channel.name}\` (\`${channel.id}\`) silindi.`,
        fields: [{ name: 'Tür', value: String(channel.type || '-'), inline: true }]
      }, 'mod'));
    } catch (error: any) {
      console.error('Kanal silme log hatası:', error);
    }
  });

  client.on('channelUpdate', async (oldChannel: any, newChannel: any) => {
    if (!newChannel.guild) return;
    const changes: string[] = [];
    if (oldChannel.name !== newChannel.name) changes.push(`İsim: ${oldChannel.name} → ${newChannel.name}`);
    if (oldChannel.topic !== newChannel.topic) changes.push('Konu değişti');
    if (!changes.length) return;

    try {
      await prisma.channelLog.create({
        data: {
          guildId: newChannel.guildId,
          channelId: newChannel.id,
          channelName: newChannel.name,
          action: 'update',
          changes: changes.join(', ')
        }
      });
      await sendLog(newChannel.guild, newChannel.guildId, 'mod', logEmbed({
        title: 'Kanal Güncellendi',
        description: `<#${newChannel.id}> kanalında değişiklik yapıldı.`,
        fields: [{ name: 'Değişiklikler', value: short(changes.join('\n'), 700), inline: false }]
      }, 'mod'));
    } catch (error: any) {
      console.error('Kanal güncelleme log hatası:', error);
    }
  });
}
