/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { logCommand } from '../../utils/helpers';

export const guard = {
  name: 'guard',
  description: 'Guard ayarlarını yönetir',
  usage: '.guard [on/off] [ayar] [değer]',
  category: 'administration',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const subCommand = args[0]?.toLowerCase();

    let config = await prisma.guardConfig.findUnique({
      where: { guildId: message.guildId! }
    });

    if (!config) {
      config = await prisma.guardConfig.create({
        data: { guildId: message.guildId! }
      });
    }

    if (!subCommand || subCommand === 'durum') {
      let exemptBots: string[] = [];
      try {
        const parsed = JSON.parse((config as any).botMessageWhitelist || '[]');
        if (Array.isArray(parsed)) exemptBots = parsed.filter((id): id is string => typeof id === 'string');
      } catch { /* boş veya bozuksa yok say */ }

      const embed = {
        title: 'Guard Ayarları',
        description: [
          `🛡️ URL Guard: ${config.urlGuardEnabled ? 'Açık' : 'Kapalı'}`,
          `📢 Kanal Guard: ${config.channelGuardEnabled ? 'Açık' : 'Kapalı'}`,
          `👑 Rol Guard: ${config.roleGuardEnabled ? 'Açık' : 'Kapalı'}`,
          `🤖 Bot Guard: ${config.botGuardEnabled ? 'Açık' : 'Kapalı'}`,
          `🪝 Webhook Guard: ${config.webhookGuardEnabled ? 'Açık' : 'Kapalı'}`,
          `😂 Emoji Guard: ${config.emojiGuardEnabled ? 'Açık' : 'Kapalı'}`,
          `📨 Anti Spam: ${config.antiSpamEnabled ? 'Açık' : 'Kapalı'}`,
          `⚔️ Anti Raid: ${config.antiRaidEnabled ? 'Açık' : 'Kapalı'}`,
          `💢 Ceza: ${config.punishment}`,
          `🤖 Muaf Botlar: ${exemptBots.length ? exemptBots.map(id => `<@${id}>`).join(', ') : 'Yok'}`,
        ].join('\n'),
        color: 0x5865F2
      };
      return message.reply({ embeds: [embed] });
    }

    if (subCommand === 'on' || subCommand === 'off') {
      const setting = args[1]?.toLowerCase();
      const value = subCommand === 'on';

      const validSettings = [
        'url', 'channel', 'role', 'bot', 'webhook', 'emoji', 'antispam', 'antiraid'
      ];

      if (!setting || !validSettings.includes(setting)) {
        return message.reply('Geçerli bir ayar belirtin: url, channel, role, bot, webhook, emoji, antispam, antiraid');
      }

      const updateData: any = {};
      switch (setting) {
        case 'url': updateData.urlGuardEnabled = value; break;
        case 'channel': updateData.channelGuardEnabled = value; break;
        case 'role': updateData.roleGuardEnabled = value; break;
        case 'bot': updateData.botGuardEnabled = value; break;
        case 'webhook': updateData.webhookGuardEnabled = value; break;
        case 'emoji': updateData.emojiGuardEnabled = value; break;
        case 'antispam': updateData.antiSpamEnabled = value; break;
        case 'antiraid': updateData.antiRaidEnabled = value; break;
      }

      await prisma.guardConfig.update({
        where: { guildId: message.guildId! },
        data: updateData
      });

      await logCommand(message, 'guard', [subCommand, setting, value.toString()], true);
      return message.reply(`Guard ayarı güncellendi: ${setting} → ${value ? 'Açık' : 'Kapalı'}`);
    }

    if (subCommand === 'ceza') {
      const punishment = args[1]?.toLowerCase();
      if (!['ban', 'kick', 'mute'].includes(punishment)) {
        return message.reply('Geçerli ceza türü: ban, kick, mute');
      }
      await prisma.guardConfig.update({
        where: { guildId: message.guildId! },
        data: { punishment }
      });
      await logCommand(message, 'guard', ['ceza', punishment], true);
      return message.reply(`Guard cezası ${punishment} olarak ayarlandı.`);
    }

    await message.reply('Geçerli bir alt komut belirtin: on, off, durum, ceza');
  }
};
