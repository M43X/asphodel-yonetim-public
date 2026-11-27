/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client } from 'discord.js';
import { prisma } from '../../database/prisma';
import { logEmbed, sendLog, short } from '../utils/log-router';

export function setupGuildLogging(client: Client) {
  client.on('guildUpdate', async (oldGuild: any, newGuild: any) => {
    const changes: string[] = [];
    if (oldGuild.name !== newGuild.name) changes.push(`İsim: ${oldGuild.name} → ${newGuild.name}`);
    if (oldGuild.verificationLevel !== newGuild.verificationLevel) changes.push('Doğrulama seviyesi değişti');
    if (oldGuild.defaultMessageNotifications !== newGuild.defaultMessageNotifications) changes.push('Bildirim ayarları değişti');
    if (!changes.length) return;

    try {
      await prisma.guildLog.create({
        data: { guildId: newGuild.id, action: 'update', changes: changes.join(', ') }
      });
      await sendLog(newGuild, newGuild.id, 'mod', logEmbed({
        title: 'Sunucu Güncellendi',
        description: `**${newGuild.name}** sunucusunda değişiklik yapıldı.`,
        fields: [{ name: 'Değişiklikler', value: short(changes.join('\n'), 700), inline: false }]
      }, 'mod'));
    } catch (error: any) {
      console.error('Sunucu güncelleme log hatası:', error);
    }
  });
}
