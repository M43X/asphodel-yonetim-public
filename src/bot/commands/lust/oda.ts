/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, VoiceChannel, ChannelType, PermissionFlagsBits } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { createRoom, deleteRoom, refreshPanel } from '../../rooms/service';

export const oda = {
  name: 'oda',
  description: 'Özel odanı yönetir',
  usage: '.oda [panel|olustur|ad <isim>|limit <n>|kilit|ac|sil|kick @kişi|transfer @kişi|bilgi]',
  category: 'rooms',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const sub = (args[0] || 'panel').toLocaleLowerCase('tr');
    const guildId = message.guildId!;
    const client = message.client;

    const room = await prisma.privateRoom.findUnique({
      where: { guildId_ownerId: { guildId, ownerId: message.author.id } }
    });

    if (sub === 'olustur' || sub === 'create') {
      if (room) return message.reply('Zaten aktif bir özel odan var. `.oda panel` ile kontrol panelini alabilirsin.');
      const voice = message.member?.voice.channel;
      if (!voice || voice.type !== ChannelType.GuildVoice) {
        return message.reply('Önce bir ses kanalına katıl (veya "Özel Oda Oluştur" kanalına gir).');
      }
      await createRoom(message.member!, voice as VoiceChannel, client);
      return message.reply('✅ Özel odan oluşturuldu. Seni yeni odaya taşıdım; kontrol paneli odanın sohbetinde.');
    }

    if (!room) {
      return message.reply('Aktif bir özel odan yok. "Özel Oda Oluştur" ses kanalına girerek oda açabilirsin.');
    }

    const channel = await message.guild!.channels.fetch(room.channelId).catch(() => null);
    if (!channel || channel.type !== ChannelType.GuildVoice) {
      await prisma.privateRoom.delete({ where: { id: room.id } }).catch(() => {});
      return message.reply('Oda kanalı bulunamadı, kayıt temizlendi.');
    }
    const voice = channel as VoiceChannel;

    switch (sub) {
      case 'panel':
        await refreshPanel(room.id, client);
        return message.reply('📬 Kontrol paneli özel odanın sohbetine gönderildi/güncellendi.');

      case 'bilgi': {
        const members = [...voice.members.values()].filter(m => !m.user.bot).map(m => m.user.tag);
        return message.reply(
          `🚪 **${voice.name}**\nDurum: ${room.locked ? 'Kilitli' : 'Açık'}\nLimit: ${room.userLimit || 'Sınırsız'}\nİçeridekiler: ${members.join(', ') || '-'}`
        );
      }

      case 'ad':
      case 'rename': {
        const name = args.slice(1).join(' ').replace(/[^\w\sğüşıöçĞÜŞİÖÇ\-'']/gu, '').trim().slice(0, 90);
        if (!name) return message.reply('Bir oda adı belirtmelisin.');
        await voice.setName(name);
        await prisma.privateRoom.update({ where: { id: room.id }, data: { name } });
        await refreshPanel(room.id, client);
        return message.reply(`✏️ Oda adı **${name}** olarak değiştirildi.`);
      }

      case 'limit': {
        const limit = Math.min(99, Math.max(0, parseInt(args[1]) || 0));
        await voice.setUserLimit(limit);
        await prisma.privateRoom.update({ where: { id: room.id }, data: { userLimit: limit } });
        await refreshPanel(room.id, client);
        return message.reply(`👥 Kişi limiti **${limit || 'sınırsız'}** olarak ayarlandı.`);
      }

      case 'kilit':
      case 'lock':
        await voice.permissionOverwrites.edit(guildId, { Connect: false });
        await prisma.privateRoom.update({ where: { id: room.id }, data: { locked: true } });
        await refreshPanel(room.id, client);
        return message.reply('🔒 Oda kilitlendi.');

      case 'ac':
      case 'unlock':
        await voice.permissionOverwrites.edit(guildId, { Connect: null });
        await prisma.privateRoom.update({ where: { id: room.id }, data: { locked: false } });
        await refreshPanel(room.id, client);
        return message.reply('🔓 Oda kilidi açıldı.');

      case 'sil':
      case 'delete':
        await deleteRoom(room.id, client, 'Sahip sildi');
        return message.reply('🗑️ Oda silindi.');

      case 'kick': {
        const target = message.mentions.members?.first();
        if (!target) return message.reply('Atılacak kullanıcıyı etiketlemelisin.');
        if (!target.voice.channelId || target.voice.channelId !== voice.id) {
          return message.reply('Bu kullanıcı odanda değil.');
        }
        await target.voice.disconnect('Oda sahibi tarafından atıldı');
        await refreshPanel(room.id, client);
        return message.reply(`🚫 ${target.user.tag} odadan atıldı.`);
      }

      case 'transfer': {
        const target = message.mentions.members?.first();
        if (!target) return message.reply('Yeni sahibi etiketlemelisin.');
        if (!target.voice.channelId || target.voice.channelId !== voice.id) {
          return message.reply('Bu kullanıcı odanda değil.');
        }
        await voice.permissionOverwrites.edit(room.ownerId, { ManageChannels: null, ViewChannel: null, Connect: null, Speak: null });
        await voice.permissionOverwrites.edit(target.id, {
          ViewChannel: true, Connect: true, Speak: true, ManageChannels: true
        });
        await prisma.privateRoom.update({
          where: { id: room.id },
          data: { ownerId: target.id, ownerName: target.user.tag }
        });
        await refreshPanel(room.id, client);
        return message.reply(`🔄 Oda sahipliği ${target.user.tag} kullanıcısına devredildi.`);
      }

      default:
        return message.reply('Geçersiz alt komut. `.oda` ile panelini alabilirsin.');
    }
  }
};
