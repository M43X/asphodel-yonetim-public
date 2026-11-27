/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, Presence, EmbedBuilder, ActivityType } from 'discord.js';
import { prisma } from '../../database/prisma';
import { formatTimestamp } from '../utils/helpers';

function presenceTexts(presence: Presence | null | undefined): string[] {
  const texts: string[] = [];
  if (!presence) return texts;
  for (const act of presence.activities || []) {
    if (act.name) texts.push(act.name);
    if ((act as any).state) texts.push((act as any).state);
    if ((act as any).details) texts.push((act as any).details);
  }
  // Custom status bazen sadece state'te olur
  return texts.filter(Boolean);
}

function matchesKeyword(presence: Presence | null | undefined, keyword: string): boolean {
  const needle = keyword.toLocaleLowerCase('tr');
  return presenceTexts(presence).some(t => t.toLocaleLowerCase('tr').includes(needle));
}

async function applyStatusRoles(guildId: string, member: any, presence: Presence | null | undefined) {
  const rules = await prisma.statusRoleRule.findMany({ where: { guildId, enabled: true } }).catch(() => [] as any[]);
  if (!rules.length || !member) return;

  for (const rule of rules) {
    const role = member.guild.roles.cache.get(rule.roleId);
    if (!role) continue;
    const me = member.guild.members.me;
    if (!me || me.roles.highest.position <= role.position) continue;

    const match = matchesKeyword(presence, rule.keyword);
    const has = member.roles.cache.has(rule.roleId);

    if (match && !has) {
      await member.roles.add(role, `Durum rolü: "${rule.keyword}"`).catch(() => {});
    } else if (!match && has) {
      await member.roles.remove(role, `Durum rolü kaldırıldı: "${rule.keyword}"`).catch(() => {});
    }
  }
}

async function trackLastSeen(guildId: string, userId: string, userName: string, oldPresence: Presence | null | undefined, newPresence: Presence | null | undefined) {
  const oldStatus = oldPresence?.status || 'offline';
  const newStatus = newPresence?.status || 'offline';
  if (oldStatus === newStatus) return;

  const now = new Date().toISOString();
  const data: any = { userName, lastStatus: newStatus, updatedAt: now };

  if (oldStatus === 'offline' && newStatus !== 'offline') data.lastOnline = now;
  if (oldStatus !== 'offline' && newStatus === 'offline') data.lastOffline = now;

  await prisma.lastSeen.upsert({
    where: { guildId_userId: { guildId, userId } },
    update: data,
    create: { guildId, userId, userName, ...data }
  }).catch(() => {});
}

export function setupPresenceFeatures(client: Client) {
  client.on('presenceUpdate', async (oldPresence, newPresence) => {
    try {
      const member = newPresence.member || oldPresence?.member;
      const guild = newPresence.guild || oldPresence?.guild;
      if (!guild || !member || member.user?.bot) return;

      await Promise.all([
        trackLastSeen(guild.id, member.id, member.user.tag, oldPresence, newPresence),
        applyStatusRoles(guild.id, member, newPresence)
      ]);
    } catch (e) {
      console.error('Presence işleme hatası:', e);
    }
  });
}

/* ---------------- Komutlar ---------------- */

export const durumRol = {
  name: 'durum-rol',
  description: 'Durum/custom status metnine göre otomatik rol verir',
  usage: '.durum-rol ekle <@rol|rolID> <metin> | .durum-rol sil <kuralID> | .durum-rol liste',
  category: 'roles',
  roleCategory: 'YONETIM',
  permissions: ['ManageRoles'],
  execute: async (message: Message, args: string[]) => {
    const sub = (args[0] || 'liste').toLocaleLowerCase('tr');
    const guildId = message.guildId!;

    if (sub === 'ekle' || sub === 'add') {
      const role = message.mentions.roles.first() || message.guild?.roles.cache.get(args[1]);
      const keyword = role ? args.slice(2).join(' ').trim() : args.slice(1).join(' ').trim();
      const targetRole = role || message.guild?.roles.cache.get(args[1]);
      if (!targetRole || !keyword) {
        return message.reply('Kullanım: `.durum-rol ekle <@rol|rolID> <durum metni>`');
      }
      const rule = await prisma.statusRoleRule.create({
        data: { guildId, keyword: keyword.slice(0, 100), roleId: targetRole.id, createdAt: new Date().toISOString() }
      });
      return message.reply(`✅ Durum rolü eklendi. Üyelerin durumunda **"${keyword}"** geçerse <@&${targetRole.id}> verilecek. (ID: \`${rule.id}\`)`);
    }

    if (sub === 'sil' || sub === 'delete' || sub === 'kaldır') {
      const id = args[1];
      if (!id) return message.reply('Kural ID belirtmelisin. `.durum-rol liste` ile görebilirsin.');
      const deleted = await prisma.statusRoleRule.deleteMany({ where: { guildId, OR: [{ id }, { id: { contains: id } }] } });
      return message.reply(deleted.count ? `✅ ${deleted.count} kural silindi.` : 'Kural bulunamadı.');
    }

    if (sub === 'ac' || sub === 'aç' || sub === 'kapat' || sub === 'kapa') {
      const id = args[1];
      const enabled = sub === 'ac' || sub === 'aç';
      if (id) {
        await prisma.statusRoleRule.updateMany({ where: { guildId, id: { contains: id } }, data: { enabled } });
        return message.reply(`✅ Kural ${enabled ? 'açıldı' : 'kapatıldı'}.`);
      }
      await prisma.statusRoleRule.updateMany({ where: { guildId }, data: { enabled } });
      return message.reply(`✅ Tüm durum rol kuralları ${enabled ? 'açıldı' : 'kapatıldı'}.`);
    }

    const rules = await prisma.statusRoleRule.findMany({ where: { guildId }, orderBy: { createdAt: 'desc' } });
    const lines = rules.map(r => `• \`${r.id.slice(0, 8)}\` — "${r.keyword}" → <@&${r.roleId}> ${r.enabled ? '🟢' : '🔴'}`);
    const embed = new EmbedBuilder()
      .setTitle('🏷️ Durum Rolleri')
      .setDescription(lines.length ? lines.join('\n') : 'Henüz kural yok. `.durum-rol ekle <@rol> <metin>` ile ekleyebilirsin.')
      .setColor(0x5865F2)
      .setFooter({ text: 'Üyenin Discord durum/custom status metni anahtar kelimeyi içerirse rol verilir.' });
    await message.reply({ embeds: [embed] });
  }
};

export const sonGorulme = {
  name: 'son-görülme',
  description: 'Kullanıcının son çevrimiçi/çevrimdışı zamanını gösterir',
  usage: '.son-görülme [@kullanıcı|ID]',
  category: 'utility',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first()
      || (args[0] ? await message.guild?.members.fetch(args[0]).catch(() => null) : null)
      || message.member!;

    const record = await prisma.lastSeen.findUnique({
      where: { guildId_userId: { guildId: message.guildId!, userId: target.id } }
    }).catch(() => null);

    const presence = target.presence?.status || 'offline';
    const statusMap: Record<string, string> = { online: '🟢 Çevrimiçi', idle: '🌙 Boşta', dnd: '⛔ Rahatsız Etmeyin', offline: '⚫ Çevrimdışı', invisible: '⚫ Görünmez' };

    const embed = new EmbedBuilder()
      .setTitle(`👁️ Son Görülme — ${target.user.tag}`)
      .setThumbnail(target.user.displayAvatarURL({ size: 128 }))
      .addFields(
        { name: 'Şu Anki Durum', value: statusMap[presence] || presence, inline: true },
        { name: 'Son Çevrimiçi', value: record?.lastOnline ? formatTimestamp(record.lastOnline) : 'Kayıt yok', inline: true },
        { name: 'Son Çevrimdışı', value: record?.lastOffline ? formatTimestamp(record.lastOffline) : 'Kayıt yok', inline: true }
      )
      .setColor(presence === 'online' ? 0x2ECC71 : presence === 'offline' ? 0x95A5A6 : 0xF39C12)
      .setFooter({ text: record ? 'Veri presence güncellemeleriyle takip edilir.' : 'Bu kullanıcı için henüz veri toplanmadı.' });

    await message.reply({ embeds: [embed] });
  }
};
