/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client } from 'discord.js';
import { prisma } from '../../database/prisma';
import { logEmbed, sendLog, short } from '../utils/log-router';

export function setupMessageLogging(client: Client) {
  client.on('messageDelete', async (message: any) => {
    if (message.author?.bot || !message.guild) return;

    try {
      let msg = message;
      if (msg.partial) msg = await msg.fetch().catch(() => null);
      if (!msg) return;

      await prisma.messageLog.create({
        data: {
          guildId: msg.guildId,
          channelId: msg.channelId,
          channelName: msg.channel?.name || 'Bilinmiyor',
          userId: msg.author?.id || 'unknown',
          userName: msg.author?.tag || 'Bilinmiyor',
          content: msg.content?.substring(0, 1000) || null,
          type: 'delete'
        }
      });

      await sendLog(msg.guild, msg.guildId, 'message', logEmbed({
        title: 'Mesaj Silindi',
        description: `${msg.author?.tag || 'Bilinmiyor'} adlı kullanıcının mesajı silindi.`,
        fields: [
          { name: 'Kanal', value: `<#${msg.channelId}>`, inline: true },
          { name: 'İçerik', value: short(msg.content || '[görsel/embed]', 500), inline: false }
        ],
        avatar: msg.author?.displayAvatarURL?.({ size: 128 })
      }, 'message'));
    } catch (error: any) {
      console.error('Mesaj log hatası:', error);
    }
  });

  client.on('messageUpdate', async (oldMessage: any, newMessage: any) => {
    if (!newMessage.guild || oldMessage.author?.bot) return;
    if (oldMessage.content === newMessage.content) return;

    try {
      let oldMsg = oldMessage;
      if (oldMsg.partial) oldMsg = await oldMsg.fetch().catch(() => null);
      if (!oldMsg) return;

      await prisma.messageLog.create({
        data: {
          guildId: oldMsg.guildId,
          channelId: oldMsg.channelId,
          channelName: oldMsg.channel?.name || 'Bilinmiyor',
          userId: oldMsg.author?.id || 'unknown',
          userName: oldMsg.author?.tag || 'Bilinmiyor',
          content: newMessage.content?.substring(0, 1000) || null,
          oldContent: oldMsg.content?.substring(0, 1000) || null,
          type: 'edit'
        }
      });

      await sendLog(newMessage.guild, newMessage.guildId, 'message', logEmbed({
        title: 'Mesaj Düzenlendi',
        description: `${oldMsg.author?.tag || 'Bilinmiyor'} adlı kullanıcı mesajını düzenledi.`,
        fields: [
          { name: 'Kanal', value: `<#${oldMsg.channelId}>`, inline: true },
          { name: 'Önce', value: short(oldMsg.content || '[görsel/embed]', 400), inline: false },
          { name: 'Sonra', value: short(newMessage.content || '[görsel/embed]', 400), inline: false }
        ],
        avatar: oldMsg.author?.displayAvatarURL?.({ size: 128 })
      }, 'message'));
    } catch (error: any) {
      console.error('Mesaj düzenleme log hatası:', error);
    }
  });
}
