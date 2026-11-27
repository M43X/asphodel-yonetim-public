/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, AuditLogEvent, EmbedBuilder } from 'discord.js';
import { auditActor, isLogChannel, logEmbed, sendLog, short } from '../utils/log-router';

/**
 * Mevcut loglayıcıların kapsamadığı Discord olayları.
 * Her olay yalnızca bir kez loglanır; kanal yönlendirmesi log-router üzerinden yapılır.
 */

const JAIL_ROLE = /jail|hapis|cezaev/i;
const reactionThrottle = new Map<string, number>();
const nameThrottle = new Map<string, number>();

function throttled(map: Map<string, number>, key: string, ms: number): boolean {
  const now = Date.now();
  for (const [k, t] of map) if (t < now - ms * 2) map.delete(k);
  const last = map.get(key) || 0;
  if (now - last < ms) return true;
  map.set(key, now);
  return false;
}

function userFields(user: any) {
  return [
    { name: 'Kullanıcı', value: `${user} (${user.tag || user.username || user.id})`, inline: true },
    { name: 'ID', value: `\`${user.id}\``, inline: true }
  ];
}

export function setupDiscordLogEvents(client: Client) {
  // ---------------- Ban / Unban ----------------
  client.on('guildBanAdd', async (ban: any) => {
    try {
      const guild = ban.guild;
      const actor = await auditActor(guild, AuditLogEvent.MemberBanAdd, ban.user.id);
      await sendLog(guild, guild.id, 'ban', logEmbed({
        title: 'Kullanıcı Yasaklandı',
        description: `${ban.user} sunucudan yasaklandı.`,
        fields: [
          ...userFields(ban.user),
          { name: 'Yetkili', value: actor ? `${actor.tag} (<@${actor.id}>) || \`${actor.id}\`` : 'Denetim kaydı bulunamadı', inline: false },
          { name: 'Sebep', value: short(actor?.reason || 'Sebep belirtilmedi', 600), inline: false }
        ],
        avatar: ban.user.displayAvatarURL?.({ size: 128 })
      }, 'ban'));
    } catch (e) {
      console.error('Ban log hatası:', e);
    }
  });

  client.on('guildBanRemove', async (ban: any) => {
    try {
      const guild = ban.guild;
      const actor = await auditActor(guild, AuditLogEvent.MemberBanRemove, ban.user.id);
      await sendLog(guild, guild.id, 'ban', logEmbed({
        title: 'Yasak Kaldırıldı',
        description: `${ban.user} kullanıcısının yasağı kaldırıldı.`,
        fields: [
          ...userFields(ban.user),
          { name: 'Yetkili', value: actor ? `${actor.tag} (<@${actor.id}>) || \`${actor.id}\`` : 'Bilinmiyor', inline: false },
          { name: 'Sebep', value: short(actor?.reason || '-', 600), inline: false }
        ],
        avatar: ban.user.displayAvatarURL?.({ size: 128 })
      }, 'ban'));
    } catch (e) {
      console.error('Unban log hatası:', e);
    }
  });

  // ---------------- Kick (yalnızca denetim kaydıyla) ----------------
  client.on('guildMemberRemove', async (member: any) => {
    try {
      const guild = member.guild;
      const actor = await auditActor(guild, AuditLogEvent.MemberKick, member.id);
      if (!actor) return; // normal ayrılma -> giriş/çıkış logu ilgilenir
      const user = member.user || { id: member.id, tag: member.id, username: member.id };
      await sendLog(guild, guild.id, 'kick', logEmbed({
        title: 'Üye Sunucudan Atıldı',
        description: `${user.tag || user.username} sunucudan atıldı.`,
        fields: [
          ...userFields(user),
          { name: 'Yetkili', value: `${actor.tag} (<@${actor.id}>) || \`${actor.id}\``, inline: false },
          { name: 'Sebep', value: short(actor.reason || 'Sebep belirtilmedi', 600), inline: false }
        ],
        avatar: user.displayAvatarURL?.({ size: 128 })
      }, 'kick'));
    } catch (e) {
      console.error('Kick log hatası:', e);
    }
  });

  // ---------------- İsim / Jail / Ceza (timeout) ----------------
  client.on('guildMemberUpdate', async (oldMember: any, newMember: any) => {
    try {
      const guild = newMember.guild;
      const user = newMember.user;

      if (oldMember.nickname !== newMember.nickname) {
        await sendLog(guild, guild.id, 'name', logEmbed({
          title: 'Sunucu İsmi Değişti',
          description: `<@${newMember.id}> adlı üyenin sunucudaki ismi değiştirildi.`,
          fields: [
            { name: 'Önce', value: short(oldMember.nickname || user.username, 200), inline: true },
            { name: 'Sonra', value: short(newMember.nickname || user.username, 200), inline: true },
            { name: 'Üye', value: `${user.tag} (\`${user.id}\`)`, inline: false }
          ],
          avatar: user.displayAvatarURL?.({ size: 128 })
        }, 'name'));
      }

      const oldRoles = oldMember.roles?.cache || new Map();
      const newRoles = newMember.roles?.cache || new Map();
      const jailChanges: string[] = [];
      for (const [id, role] of newRoles) {
        if (!oldRoles.has(id) && JAIL_ROLE.test((role as any).name || '')) jailChanges.push(`➕ ${(role as any).name} (<@&${id}>)`);
      }
      for (const [id, role] of oldRoles) {
        if (!newRoles.has(id) && JAIL_ROLE.test((role as any).name || '')) jailChanges.push(`➖ ${(role as any).name} (<@&${id}>)`);
      }
      if (jailChanges.length) {
        const actor = await auditActor(guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
        await sendLog(guild, guild.id, 'jail', logEmbed({
          title: 'Jail Durumu Değişti',
          description: `<@${newMember.id}> (${user.tag}) için jail rolü değiştirildi.`,
          fields: [
            { name: 'Değişiklik', value: jailChanges.join('\n').slice(0, 900), inline: false },
            { name: 'Yetkili', value: actor ? `${actor.tag} (<@${actor.id}>)` : 'Bilinmiyor', inline: true }
          ],
          avatar: user.displayAvatarURL?.({ size: 128 })
        }, 'jail'));
      }

      const before = oldMember.communicationDisabledUntilTimestamp || null;
      const after = newMember.communicationDisabledUntilTimestamp || null;
      if (before !== after) {
        const actor = await auditActor(guild, AuditLogEvent.MemberUpdate, newMember.id);
        const duration = after ? `${Math.max(1, Math.ceil((after - Date.now()) / 60000))} dakika` : 'Kaldırıldı';
        await sendLog(guild, guild.id, 'punish', logEmbed({
          title: after ? 'Susturma Cezası' : 'Susturma Kaldırıldı',
          description: `<@${newMember.id}> (${user.tag})`,
          fields: [
            { name: 'Süre', value: duration, inline: true },
            { name: 'Yetkili', value: actor ? `${actor.tag} (<@${actor.id}>)` : 'Bilinmiyor', inline: true },
            { name: 'Sebep', value: short(actor?.reason || '-', 600), inline: false }
          ],
          avatar: user.displayAvatarURL?.({ size: 128 })
        }, 'punish'));
      }
    } catch (e) {
      console.error('Üye güncelleme log hatası:', e);
    }
  });

  // ---------------- Global isim değişikliği ----------------
  client.on('userUpdate', async (oldUser: any, newUser: any) => {
    try {
      if (oldUser.username === newUser.username && oldUser.globalName === newUser.globalName) return;
      if (throttled(nameThrottle, newUser.id, 10_000)) return;
      for (const guild of client.guilds.cache.values()) {
        const member = guild.members.cache.get(newUser.id) || await guild.members.fetch(newUser.id).catch(() => null);
        if (!member) continue;
        await sendLog(guild, guild.id, 'name', logEmbed({
          title: 'Kullanıcı Adı Değişti',
          description: `<@${newUser.id}> adlı kullanıcının Discord ismi değiştirildi.`,
          fields: [
            { name: 'Önce', value: short(oldUser.tag || oldUser.username, 200), inline: true },
            { name: 'Sonra', value: short(newUser.tag || newUser.username, 200), inline: true },
            { name: 'ID', value: `\`${newUser.id}\``, inline: false }
          ],
          avatar: newUser.displayAvatarURL?.({ size: 128 })
        }, 'name'));
      }
    } catch (e) {
      console.error('Kullanıcı isim log hatası:', e);
    }
  });

  // ---------------- Toplu mesaj silme ----------------
  client.on('messageDeleteBulk', async (messages: any) => {
    try {
      const first = messages.first();
      if (!first) return;
      const guild = first.guild;
      if (!guild) return;
      const actor = await auditActor(guild, AuditLogEvent.MessageBulkDelete);
      let channel = first.channel;
      if (channel?.partial) channel = await channel.fetch().catch(() => channel);
      await sendLog(guild, guild.id, 'message', logEmbed({
        title: 'Toplu Mesaj Silindi',
        description: `${messages.size} mesaj silindi.`,
        fields: [
          { name: 'Kanal', value: channel ? `<#${channel.id}> (${channel.name || channel.id})` : `\`${first.channelId}\``, inline: true },
          { name: 'Yetkili', value: actor ? `${actor.tag} (<@${actor.id}>)` : 'Bilinmiyor', inline: true },
          { name: 'Sebep', value: short(actor?.reason || '-', 600), inline: false }
        ]
      }, 'message'));
    } catch (e) {
      console.error('Toplu mesaj log hatası:', e);
    }
  });

  // ---------------- Davet oluşturma / silme ----------------
  client.on('inviteCreate', async (invite: any) => {
    try {
      const guild = invite.guild;
      if (!guild?.id) return;
      await sendLog(guild, guild.id, 'invite', logEmbed({
        title: 'Davet Oluşturuldu',
        description: `Yeni bir davet bağlantısı oluşturuldu.`,
        fields: [
          { name: 'Kod', value: `\`${invite.code}\``, inline: true },
          { name: 'Oluşturan', value: invite.inviter ? `${invite.inviter.tag} (<@${invite.inviter.id}>)` : 'Bilinmiyor', inline: true },
          { name: 'Kanal', value: invite.channel ? `<#${invite.channel.id}>` : '-', inline: true },
          { name: 'Kullanım Limiti', value: invite.maxUses ? String(invite.maxUses) : 'Sınırsız', inline: true }
        ]
      }, 'invite'));
    } catch (e) {
      console.error('Davet oluşturma log hatası:', e);
    }
  });

  client.on('inviteDelete', async (invite: any) => {
    try {
      const guild = invite.guild;
      if (!guild?.id) return;
      const actor = await auditActor(guild, AuditLogEvent.InviteDelete);
      await sendLog(guild, guild.id, 'invite', logEmbed({
        title: 'Davet Silindi',
        description: 'Bir davet bağlantısı silindi.',
        fields: [
          { name: 'Kod', value: `\`${invite.code}\``, inline: true },
          { name: 'Yetkili', value: actor ? `${actor.tag} (<@${actor.id}>)` : 'Bilinmiyor', inline: true }
        ]
      }, 'invite'));
    } catch (e) {
      console.error('Davet silme log hatası:', e);
    }
  });

  // ---------------- Emoji ----------------
  client.on('emojiCreate', async (emoji: any) => {
    try {
      const guild = emoji.guild;
      if (!guild?.id) return;
      const actor = await auditActor(guild, AuditLogEvent.EmojiCreate, emoji.id);
      await sendLog(guild, guild.id, 'emoji', logEmbed({
        title: 'Emoji Eklendi',
        description: `${emoji} **${emoji.name}** sunucuya eklendi.`,
        fields: [{ name: 'Ekleyen', value: actor ? `${actor.tag} (<@${actor.id}>)` : 'Bilinmiyor', inline: true }]
      }, 'emoji'));
    } catch (e) {
      console.error('Emoji ekleme log hatası:', e);
    }
  });

  client.on('emojiDelete', async (emoji: any) => {
    try {
      const guild = emoji.guild;
      if (!guild?.id) return;
      const actor = await auditActor(guild, AuditLogEvent.EmojiDelete);
      await sendLog(guild, guild.id, 'emoji', logEmbed({
        title: 'Emoji Silindi',
        description: `${emoji} **${emoji.name}** sunucudan silindi.`,
        fields: [{ name: 'Silen', value: actor ? `${actor.tag} (<@${actor.id}>)` : 'Bilinmiyor', inline: true }]
      }, 'emoji'));
    } catch (e) {
      console.error('Emoji silme log hatası:', e);
    }
  });

  client.on('emojiUpdate', async (oldEmoji: any, newEmoji: any) => {
    try {
      const guild = newEmoji.guild;
      if (!guild?.id || oldEmoji.name === newEmoji.name) return;
      const actor = await auditActor(guild, AuditLogEvent.EmojiUpdate, newEmoji.id);
      await sendLog(guild, guild.id, 'emoji', logEmbed({
        title: 'Emoji Adı Değişti',
        description: `${newEmoji} emoji adı güncellendi.`,
        fields: [
          { name: 'Önce', value: short(oldEmoji.name, 100), inline: true },
          { name: 'Sonra', value: short(newEmoji.name, 100), inline: true },
          { name: 'Değiştiren', value: actor ? `${actor.tag} (<@${actor.id}>)` : 'Bilinmiyor', inline: false }
        ]
      }, 'emoji'));
    } catch (e) {
      console.error('Emoji güncelleme log hatası:', e);
    }
  });

  // ---------------- Tepkiler ----------------
  const reactionLog = async (message: any, emoji: any, user: any, action: string) => {
    try {
      let msg = message;
      if (msg?.partial) msg = await msg.fetch().catch(() => null);
      if (!msg?.guild) return;
      const key = `${msg.guild.id}:${user?.id || 'unknown'}:${emoji?.id || emoji?.name}:${action}`;
      if (throttled(reactionThrottle, key, 2_000)) return;
      if (await isLogChannel(msg.guild.id, msg.channelId)) return; // kendi log kanallarımıza tepki -> döngü

      await sendLog(msg.guild, msg.guild.id, 'reaction', logEmbed({
        title: action === 'add' ? 'Tepki Eklendi' : 'Tepki Kaldırıldı',
        description: `${user ? `<@${user.id}>` : 'Bir kullanıcı'} **${action === 'add' ? 'tepki ekledi' : 'tepkisini kaldırdı'}.`,
        fields: [
          { name: 'Emoji', value: String(emoji || '-'), inline: true },
          { name: 'Kanal', value: `<#${msg.channelId}>`, inline: true },
          { name: 'Mesaj', value: short(msg.content || '[görsel/embed]', 120), inline: false }
        ]
      }, 'reaction'));
    } catch (e) {
      console.error('Tepki log hatası:', e);
    }
  };

  client.on('messageReactionAdd', async (reaction: any, user: any) => {
    await reactionLog(reaction.message, reaction.emoji, user, 'add');
  });

  client.on('messageReactionRemove', async (reaction: any, user: any) => {
    await reactionLog(reaction.message, reaction.emoji, user, 'remove');
  });

  client.on('messageReactionRemoveAll', async (message: any) => {
    await reactionLog(message, '🗑️ (tüm tepkiler)', null, 'remove');
  });

  client.on('messageReactionRemoveEmoji', async (reaction: any) => {
    await reactionLog(reaction.message, reaction.emoji, null, 'remove');
  });
}
