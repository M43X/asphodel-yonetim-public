/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { getRoomConfig } from '../../rooms/service';

export const odaAyar = {
  name: 'oda-ayar',
  description: 'Özel oda sistemini yapılandırır',
  usage: '.oda-ayar [durum|ac|kapat|trigger <isim>|kanal <#kanal>|kategori <id>|lobby <#kanal>|varsayilan <şablon>|limit <n>]',
  category: 'rooms',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const config = await getRoomConfig(guildId);
    const sub = (args[0] || 'durum').toLocaleLowerCase('tr');

    if (sub === 'durum') {
      return message.reply(
        `🚪 **Özel Oda Ayarları**\n` +
        `Durum: ${config.enabled ? 'Açık' : 'Kapalı'}\n` +
        `Tetikleyici isim: \`${config.triggerName}\`\n` +
        `Tetikleyici kanal: ${config.triggerChannelId ? `<#${config.triggerChannelId}>` : 'isim ile'}\n` +
        `Kategori: ${config.categoryId ? `<#${config.categoryId}>` : 'tetikleyicinin kategorisi'}\n` +
        `Lobi/panel kanalı: ${config.lobbyChannelId ? `<#${config.lobbyChannelId}>` : 'DM (yoksa log)'}\n` +
        `Oda adı şablonu: \`${config.defaultName}\`\n` +
        `Varsayılan limit: ${config.defaultLimit || 'Sınırsız'}`
      );
    }

    if (sub === 'ac' || sub === 'kapat') {
      await prisma.privateRoomConfig.update({ where: { guildId }, data: { enabled: sub === 'ac' } });
      return message.reply(`✅ Özel oda sistemi **${sub === 'ac' ? 'açıldı' : 'kapatıldı'}**.`);
    }

    if (sub === 'trigger') {
      const value = args.slice(1).join(' ');
      if (!value) return message.reply('Bir kanal adı belirtmelisin.');
      await prisma.privateRoomConfig.update({
        where: { guildId },
        data: { triggerName: value.slice(0, 90), triggerChannelId: null }
      });
      return message.reply(`✅ Tetikleyici kanal adı: \`${value}\``);
    }

    if (sub === 'kanal') {
      const id = message.mentions.channels.first()?.id || args[1];
      if (!id || id === 'off') {
        await prisma.privateRoomConfig.update({ where: { guildId }, data: { triggerChannelId: null } });
        return message.reply('✅ Tetikleyici kanal sıfırlandı, isim eşleşmesi kullanılacak.');
      }
      await prisma.privateRoomConfig.update({ where: { guildId }, data: { triggerChannelId: id } });
      return message.reply(`✅ Tetikleyici kanal: <#${id}>`);
    }

    if (sub === 'kategori') {
      const id = args[1];
      await prisma.privateRoomConfig.update({
        where: { guildId },
        data: { categoryId: !id || id === 'off' ? null : id }
      });
      return message.reply(!id || id === 'off' ? '✅ Kategori sıfırlandı.' : `✅ Odalar <#${id}> kategorisinde açılacak.`);
    }

    if (sub === 'lobby') {
      const id = message.mentions.channels.first()?.id || args[1];
      await prisma.privateRoomConfig.update({
        where: { guildId },
        data: { lobbyChannelId: !id || id === 'off' ? null : id }
      });
      return message.reply(!id || id === 'off' ? '✅ Lobi kanalı sıfırlandı.' : `✅ DM kapalıysa panel <#${id}> kanalına gönderilecek.`);
    }

    if (sub === 'varsayilan') {
      const value = args.slice(1).join(' ');
      if (!value) return message.reply('Bir şablon belirtmelisin. `{user}` kullanıcı adına dönüşür.');
      await prisma.privateRoomConfig.update({ where: { guildId }, data: { defaultName: value.slice(0, 90) } });
      return message.reply(`✅ Oda adı şablonu: \`${value}\``);
    }

    if (sub === 'limit') {
      const limit = Math.min(99, Math.max(0, parseInt(args[1]) || 0));
      await prisma.privateRoomConfig.update({ where: { guildId }, data: { defaultLimit: limit } });
      return message.reply(`✅ Varsayılan kişi limiti: **${limit || 'sınırsız'}**`);
    }

    return message.reply('Geçersiz alt komut. `.oda-ayar durum` ile ayarları görebilirsin.');
  }
};
