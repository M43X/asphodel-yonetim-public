/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder, MessageReaction, User, PartialMessageReaction, PartialUser } from 'discord.js';
import { prisma } from '../../database/prisma';

function emojiKey(emoji: any): string {
  return emoji?.id || emoji?.name || '';
}

async function fetchPartials(reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser) {
  if (reaction.partial) await reaction.fetch().catch(() => {});
  if (user.partial) await user.fetch().catch(() => {});
  if (reaction.message?.partial) await reaction.message.fetch().catch(() => {});
}

async function handle(reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser, added: boolean) {
  if (user.bot) return;
  await fetchPartials(reaction, user);
  const msg = reaction.message;
  if (!msg?.guildId || !msg.id) return;
  const key = emojiKey(reaction.emoji);
  if (!key) return;

  const rule = await (prisma as any).reactionRole.findUnique({
    where: { guildId_messageId_emoji: { guildId: msg.guildId, messageId: msg.id, emoji: key } }
  }).catch(() => null);
  if (!rule) return;

  const guild = msg.guild || await msg.client.guilds.fetch(msg.guildId).catch(() => null);
  if (!guild) return;
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (!member) return;
  const role = guild.roles.cache.get(rule.roleId);
  if (!role) return;
  const me = guild.members.me;
  if (!me || me.roles.highest.position <= role.position) return;

  try {
    if (rule.mode === 'add') {
      if (added) await member.roles.add(role).catch(() => {});
    } else if (rule.mode === 'remove') {
      if (added) await member.roles.remove(role).catch(() => {});
    } else { // toggle
      if (added) {
        if (!member.roles.cache.has(role.id)) await member.roles.add(role).catch(() => {});
      } else {
        if (member.roles.cache.has(role.id)) await member.roles.remove(role).catch(() => {});
      }
    }
  } catch {}
}

export function setupReactionRoles(client: Client) {
  client.on('messageReactionAdd', async (reaction, user) => { await handle(reaction as any, user as any, true); });
  client.on('messageReactionRemove', async (reaction, user) => { await handle(reaction as any, user as any, false); });
}

function parseEmojiInput(input: string): string | null {
  if (!input) return null;
  const m = input.match(/^<a?:\w+:([0-9]+)>$/);
  if (m) return m[1];
  // unicode emoji or name
  return input;
}

export const tepkiRol = {
  name: 'tepki-rol',
  description: 'Tepki rol sistemi: mesaja emoji tepkisi ile rol ver/al',
  usage: '.tepki-rol <ekle|sil|liste> ...',
  category: 'roles',
  roleCategory: 'YONETIM',
  permissions: ['ManageRoles'],
  execute: async (message: Message, args: string[]) => {
    if (!message.guildId) return;
    const sub = (args[0] || '').toLocaleLowerCase('tr');

    if (sub === 'ekle' || sub === 'add') {
      // .tepki-rol ekle <mesajID> <emoji> <@rol> [toggle|add|remove] [#kanal]
      const messageId = args[1];
      const emojiRaw = args[2];
      const role = message.mentions.roles.first() || (args[3] ? message.guild?.roles.cache.get(args[3]) : null);
      const mode = (args.find(a => ['toggle','add','remove'].includes(a.toLowerCase())) || 'toggle').toLowerCase();
      const channel = message.mentions.channels.first() || message.channel;
      if (!messageId || !emojiRaw || !role) {
        return message.reply('Kullanım: `.tepki-rol ekle <mesajID> <emoji> <@rol> [toggle|add|remove] [#kanal]`');
      }
      const emoji = parseEmojiInput(emojiRaw);
      if (!emoji) return message.reply('Geçerli bir emoji belirtin.');

      const targetMsg = await (channel as any).messages?.fetch(messageId).catch(() => null);
      if (!targetMsg) return message.reply('Mesaj bulunamadı. Mesaj ID ve kanalın doğru olduğundan emin olun.');
      await targetMsg.react(emojiRaw).catch(() => {});

      await (prisma as any).reactionRole.upsert({
        where: { guildId_messageId_emoji: { guildId: message.guildId, messageId, emoji } },
        update: { channelId: (channel as any).id, roleId: role.id, mode, createdBy: message.author.id },
        create: { guildId: message.guildId, channelId: (channel as any).id, messageId, emoji, roleId: role.id, mode, createdBy: message.author.id, createdAt: new Date().toISOString() }
      });
      return message.reply(`✅ Tepki rol eklendi: ${emojiRaw} → **${role.name}** (mod: ${mode}, mesaj: \`${messageId}\`).`);
    }

    if (sub === 'sil' || sub === 'remove' || sub === 'kaldır' || sub === 'kaldir') {
      const messageId = args[1];
      const emojiRaw = args[2];
      if (!messageId || !emojiRaw) return message.reply('Kullanım: `.tepki-rol sil <mesajID> <emoji>`');
      const emoji = parseEmojiInput(emojiRaw);
      const res = await (prisma as any).reactionRole.deleteMany({ where: { guildId: message.guildId, messageId, emoji } });
      return message.reply(res.count ? '✅ Tepki rol kuralı silindi.' : 'Kural bulunamadı.');
    }

    if (sub === 'liste' || sub === 'list' || !sub) {
      const rules = await (prisma as any).reactionRole.findMany({ where: { guildId: message.guildId }, orderBy: { createdAt: 'desc' }, take: 20 });
      if (!rules.length) return message.reply('Kayıtlı tepki rol kuralı yok.');
      const lines = rules.map((r: any, i: number) => `${i + 1}. Mesaj \`${r.messageId}\` • Emoji: ${r.emoji.length > 10 ? `<:e:${r.emoji}>` : r.emoji} • Rol: <@&${r.roleId}> • Mod: ${r.mode}`);
      const embed = new EmbedBuilder().setTitle('🎭 Tepki Rol Kuralları').setDescription(lines.join('\n').slice(0, 4000)).setColor(0x9B59B6);
      return message.reply({ embeds: [embed] });
    }

    return message.reply('Kullanım: `.tepki-rol <ekle|sil|liste>`');
  }
};
