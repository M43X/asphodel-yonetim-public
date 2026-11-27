/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder, Guild, GuildMember, Invite } from 'discord.js';
import { prisma } from '../../database/prisma';
import { formatDuration } from '../utils/helpers';
import { sendLog } from '../utils/log-router';

const inviteCache = new Map<string, Map<string, { uses: number; inviterId: string | null; inviterName: string | null }>>();

async function getConfig(guildId: string) {
  let cfg = await (prisma as any).inviteTrackerConfig.findUnique({ where: { guildId } });
  if (!cfg) cfg = await (prisma as any).inviteTrackerConfig.create({ data: { guildId, updatedAt: new Date().toISOString() } });
  return cfg;
}

async function snapshotInvites(guild: Guild) {
  try {
    const invites = await guild.invites.fetch().catch(() => null);
    if (!invites) return;
    const map = new Map<string, { uses: number; inviterId: string | null; inviterName: string | null }>();
    for (const inv of invites.values()) {
      map.set(inv.code, {
        uses: inv.uses || 0,
        inviterId: inv.inviter?.id || null,
        inviterName: inv.inviter?.tag || null,
      });
      await (prisma as any).inviteCache.upsert({
        where: { guildId_code: { guildId: guild.id, code: inv.code } },
        update: { uses: inv.uses || 0, inviterId: inv.inviter?.id || null, inviterName: inv.inviter?.tag || null, updatedAt: new Date().toISOString() },
        create: { guildId: guild.id, code: inv.code, uses: inv.uses || 0, inviterId: inv.inviter?.id || null, inviterName: inv.inviter?.tag || null, updatedAt: new Date().toISOString() }
      }).catch(() => {});
    }
    inviteCache.set(guild.id, map);
  } catch {}
}

function fmtInviter(id: string | null, name: string | null) {
  if (!id) return 'Bilinmiyor';
  return `${name || 'Bilinmeyen'} (<@${id}>)`;
}

export function setupInviteTracker(client: Client) {
  let initialized = false;
  const init = async () => {
    if (initialized) return;
    initialized = true;
    for (const [, guild] of client.guilds.cache) {
      await snapshotInvites(guild);
    }
  };
  client.once('clientReady', init);

  client.on('inviteCreate', async (invite: Invite) => {
    const guild = invite.guild;
    if (!guild || !('id' in guild)) return;
    const gid = (guild as Guild).id;
    const map = inviteCache.get(gid) || new Map();
    map.set(invite.code, { uses: invite.uses || 0, inviterId: invite.inviter?.id || null, inviterName: invite.inviter?.tag || null });
    inviteCache.set(gid, map);
    await (prisma as any).inviteCache.upsert({
      where: { guildId_code: { guildId: gid, code: invite.code } },
      update: { uses: invite.uses || 0, inviterId: invite.inviter?.id || null, inviterName: invite.inviter?.tag || null, updatedAt: new Date().toISOString() },
      create: { guildId: gid, code: invite.code, uses: invite.uses || 0, inviterId: invite.inviter?.id || null, inviterName: invite.inviter?.tag || null, updatedAt: new Date().toISOString() }
    }).catch(() => {});
  });

  client.on('inviteDelete', async (invite: Invite) => {
    const guild = invite.guild as any;
    if (!guild?.id) return;
    inviteCache.get(guild.id)?.delete(invite.code);
    await (prisma as any).inviteCache.deleteMany({ where: { guildId: guild.id, code: invite.code } }).catch(() => {});
  });

  client.on('guildCreate', async (guild: Guild) => { await snapshotInvites(guild); });

  client.on('guildMemberAdd', async (member: GuildMember) => {
    const cfg = await getConfig(member.guild.id).catch(() => null);
    const before = inviteCache.get(member.guild.id) || new Map();
    const afterInvites = await member.guild.invites.fetch().catch(() => null);

    let usedCode: string | null = null;
    let inviterId: string | null = null;
    let inviterName: string | null = null;

    if (afterInvites) {
      for (const inv of afterInvites.values()) {
        const prev = before.get(inv.code);
        const prevUses = prev?.uses ?? 0;
        const nowUses = inv.uses || 0;
        if (nowUses > prevUses) {
          usedCode = inv.code;
          inviterId = inv.inviter?.id || prev?.inviterId || null;
          inviterName = inv.inviter?.tag || prev?.inviterName || null;
          break;
        }
      }
      // refresh cache
      const map = new Map<string, any>();
      for (const inv of afterInvites.values()) {
        map.set(inv.code, { uses: inv.uses || 0, inviterId: inv.inviter?.id || null, inviterName: inv.inviter?.tag || null });
      }
      inviteCache.set(member.guild.id, map);
    }

    // vanity / unknown fallback
    if (!usedCode && member.guild.vanityURLCode) {
      // best-effort: cannot reliably attribute vanity; leave inviter unknown
    }

    const accountAgeDays = (Date.now() - member.user.createdTimestamp) / 86400000;
    const isFake = accountAgeDays < 3; // basit sahte/şüpheli işareti (bilgilendirme)

    await (prisma as any).inviteJoin.upsert({
      where: { guildId_userId: { guildId: member.guild.id, userId: member.id } },
      update: {
        userName: member.user.tag, inviterId, inviterName, inviteCode: usedCode,
        isFake, joinedAt: new Date().toISOString(), leftAt: null, active: true
      },
      create: {
        guildId: member.guild.id, userId: member.id, userName: member.user.tag,
        inviterId, inviterName, inviteCode: usedCode, isFake,
        joinedAt: new Date().toISOString(), active: true
      }
    }).catch(() => {});

    {
      const who = fmtInviter(inviterId, inviterName);
      const codeTxt = usedCode ? `\`${usedCode}\`` : 'Bilinmiyor/Vanity';
      const ageTxt = formatDuration(Date.now() - member.user.createdTimestamp);
      const embed = new EmbedBuilder()
        .setTitle('📨 Davet Takibi')
        .setColor(isFake ? 0xF39C12 : 0x2ECC71)
        .setDescription(`${member} sunucuya katıldı.`)
        .addFields(
          { name: 'Davet Eden', value: who, inline: true },
          { name: 'Davet Kodu', value: codeTxt, inline: true },
          { name: 'Hesap Yaşı', value: ageTxt, inline: true }
        )
        .setFooter({ text: isFake ? 'Yeni/şüpheli hesap (< 3 gün)' : 'Davet kaydedildi' });
      await sendLog(member.guild, member.guild.id, 'invite', embed).catch(() => {});
    }
  });

  client.on('guildMemberRemove', async (member: GuildMember | any) => {
    try {
      // updateMany: kayıt yoksa Prisma "record not found" hatası üretmez.
      await (prisma as any).inviteJoin.updateMany({
        where: { guildId: member.guild.id, userId: member.id },
        data: { leftAt: new Date().toISOString(), active: false }
      }).catch(() => {});
    } catch {}
  });
}

export const davetTakip = {
  name: 'davet-takip',
  description: 'Davet takip sistemini ayarlar',
  usage: '.davet-takip <aç|kapat|log|yenile|durum>',
  category: 'invite',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    if (!message.guildId) return;
    const sub = (args[0] || '').toLocaleLowerCase('tr');
    const cfg = await getConfig(message.guildId);
    if (sub === 'aç' || sub === 'ac' || sub === 'on') {
      await (prisma as any).inviteTrackerConfig.update({ where: { guildId: message.guildId }, data: { enabled: true, updatedAt: new Date().toISOString() } });
      await snapshotInvites(message.guild!);
      return message.reply('✅ Davet takip sistemi açıldı ve davetler önbelleğe alındı.');
    }
    if (sub === 'kapat' || sub === 'off') {
      await (prisma as any).inviteTrackerConfig.update({ where: { guildId: message.guildId }, data: { enabled: false, updatedAt: new Date().toISOString() } });
      return message.reply('✅ Davet takip sistemi kapatıldı.');
    }
    if (sub === 'log') {
      const ch = message.mentions.channels.first();
      if (!ch) return message.reply('Kullanım: `.davet-takip log <#kanal|kapat>`');
      await (prisma as any).inviteTrackerConfig.update({ where: { guildId: message.guildId }, data: { logChannelId: ch.id, updatedAt: new Date().toISOString() } });
      return message.reply(`✅ Davet log kanalı ${ch} olarak ayarlandı.`);
    }
    if (sub === 'yenile' || sub === 'refresh') {
      await snapshotInvites(message.guild!);
      return message.reply('✅ Davet önbelleği yenilendi.');
    }
    if (sub === 'durum' || !sub) {
      return message.reply(
        `**Davet Takip Durumu**\n` +
        `• Durum: ${cfg.enabled ? 'Açık' : 'Kapalı'}\n` +
        `• Log Kanalı: ${cfg.logChannelId ? `<#${cfg.logChannelId}>` : 'Yok'}`
      );
    }
    return message.reply('Kullanım: `.davet-takip <aç|kapat|log #kanal|yenile|durum>`');
  }
};

export const davetler = {
  name: 'davetler',
  description: 'Kullanıcının davet istatistiklerini gösterir',
  usage: '.davetler [@kullanıcı]',
  category: 'invite',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    if (!message.guildId) return;
    const target = message.mentions.users.first() || message.author;
    const joins = await (prisma as any).inviteJoin.findMany({ where: { guildId: message.guildId, inviterId: target.id } });
    const total = joins.length;
    const active = joins.filter((j: any) => j.active).length;
    const left = joins.filter((j: any) => !j.active).length;
    const fake = joins.filter((j: any) => j.isFake).length;

    const whoInvitedMe = await (prisma as any).inviteJoin.findUnique({ where: { guildId_userId: { guildId: message.guildId, userId: target.id } } }).catch(() => null);

    const embed = new EmbedBuilder()
      .setTitle(`📨 Davet İstatistikleri - ${target.username}`)
      .setThumbnail(target.displayAvatarURL({ size: 128 }))
      .setColor(0x5865F2)
      .addFields(
        { name: 'Toplam Davet', value: `${total}`, inline: true },
        { name: 'Aktif', value: `${active}`, inline: true },
        { name: 'Ayrılan', value: `${left}`, inline: true },
        { name: 'Şüpheli (<3 gün)', value: `${fake}`, inline: true },
        { name: 'Seni Davet Eden', value: whoInvitedMe ? fmtInviter(whoInvitedMe.inviterId, whoInvitedMe.inviterName) : 'Bilinmiyor', inline: false }
      );
    await message.reply({ embeds: [embed] });
  }
};
