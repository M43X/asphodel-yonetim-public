/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';

const DEFAULT_BAD_WORDS = [
  'amk', 'amına', 'siktir', 'sik', 'kızım', 'oç', 'piç', 'gerizekalı', 'aptal', 'salak',
  'mal', 'ibne', 'lavuk', 'kaltak', 'orospu', 'pezevenk', 'yavşak', 'şerefsiz', 'döl'
];

const FILTER_CACHE_TTL_MS = 15_000;
const filterCache = new Map<string, { data: any; expires: number }>();

async function getConfig(guildId: string, fresh = false) {
  const now = Date.now();
  const hit = filterCache.get(guildId);
  if (!fresh && hit && hit.expires > now) return hit.data;

  let config = await prisma.filterConfig.findUnique({ where: { guildId } });
  if (!config) config = await prisma.filterConfig.create({ data: { guildId } });
  const data = config as any;
  filterCache.set(guildId, { data, expires: Date.now() + FILTER_CACHE_TTL_MS });
  return data;
}

function parseList(json: string): string[] {
  try { const v = JSON.parse(json); return Array.isArray(v) ? v : []; } catch { return []; }
}

export const filter = {
  name: 'filter',
  description: 'Mesaj filtrelerini ve medya kanalını yönetir',
  usage: '.filter <durum|küfür|reklam|caps|ceza|kelime-ekle|kelime-sil|sıfırla|medya-ekle|medya-sil|medya-liste>',
  category: 'filters',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const config = await getConfig(guildId);
    const sub = (args[0] || 'durum').toLocaleLowerCase('tr');
    const value = (args[1] || '').toLocaleLowerCase('tr');
    const invalidate = () => filterCache.delete(guildId);

    if (sub === 'durum') {
      const banned = parseList(config.bannedWords);
      const media = parseList((config as any).mediaChannels || '[]');
      const embed = new EmbedBuilder()
        .setTitle('🛡️ Filtre Ayarları')
        .addFields(
          { name: 'Küfür Engel', value: config.badWordEnabled ? 'Açık' : 'Kapalı', inline: true },
          { name: 'Reklam Engel', value: config.adEnabled ? 'Açık' : 'Kapalı', inline: true },
          { name: 'Caps Engel', value: config.capsEnabled ? 'Açık' : 'Kapalı', inline: true },
          { name: 'Ceza', value: config.action, inline: true },
          { name: 'Medya Kanalları', value: media.length ? media.map((id: string) => `<#${id}>`).join(', ') : 'Yok', inline: false },
          { name: 'Yasaklı Kelimeler', value: banned.length ? banned.slice(0, 30).join(', ') + (banned.length > 30 ? ` (+${banned.length - 30})` : '') : 'Yok', inline: false }
        )
        .setColor(0xE67E22);
      return message.reply({ embeds: [embed] });
    }

    const toggle = (v: string) => v === 'aç' || v === 'ac' || v === 'on' || v === '1' || v === 'true';
    if (sub === 'küfur' || sub === 'kufur' || sub === 'küfür-engel' || sub === 'kufur-engel') {
      const enabled = toggle(value || 'aç');
      await prisma.filterConfig.update({ where: { guildId }, data: { badWordEnabled: enabled } as any });
      invalidate();
      return message.reply(`✅ Küfür filtresi **${enabled ? 'açıldı' : 'kapatıldı'}**.`);
    }
    if (sub === 'reklam' || sub === 'reklam-engel') {
      const enabled = toggle(value || 'aç');
      await prisma.filterConfig.update({ where: { guildId }, data: { adEnabled: enabled } as any });
      invalidate();
      return message.reply(`✅ Reklam filtresi **${enabled ? 'açıldı' : 'kapatıldı'}**.`);
    }
    if (sub === 'caps' || sub === 'capslock' || sub === 'capslock-koruma') {
      const enabled = toggle(value || 'aç');
      await prisma.filterConfig.update({ where: { guildId }, data: { capsEnabled: enabled } as any });
      invalidate();
      return message.reply(`✅ Caps filtresi **${enabled ? 'açıldı' : 'kapatıldı'}**.`);
    }
    if (sub === 'action' || sub === 'ceza') {
      if (!['delete', 'mute', 'warn'].includes(value)) return message.reply('Ceza: `delete`, `mute` veya `warn` olabilir.');
      await prisma.filterConfig.update({ where: { guildId }, data: { action: value } as any });
      invalidate();
      return message.reply(`✅ Filtre cezası **${value}** olarak ayarlandı.`);
    }
    if (sub === 'kelime-ekle' || sub === 'kelime' || sub === 'yasaklı-kelime') {
      const word = args.slice(1).join(' ').toLocaleLowerCase('tr').trim();
      if (!word) return message.reply('Bir kelime belirtmelisin.');
      const words = parseList(config.bannedWords);
      if (!words.includes(word)) words.push(word);
      await prisma.filterConfig.update({ where: { guildId }, data: { bannedWords: JSON.stringify(words.slice(0, 100)) } as any });
      invalidate();
      return message.reply(`✅ \`${word}\` yasaklı kelimelere eklendi.`);
    }
    if (sub === 'kelime-sil') {
      const word = args.slice(1).join(' ').toLocaleLowerCase('tr').trim();
      const words = parseList(config.bannedWords).filter(w => w !== word);
      await prisma.filterConfig.update({ where: { guildId }, data: { bannedWords: JSON.stringify(words) } as any });
      invalidate();
      return message.reply(`✅ \`${word}\` listeden kaldırıldı.`);
    }
    if (sub === 'sifirla' || sub === 'sıfırla' || sub === 'yasaklı-kelime-sıfırla' || sub === 'yasakli-kelime-sifirla') {
      await prisma.filterConfig.update({ where: { guildId }, data: { bannedWords: '[]' } as any });
      invalidate();
      return message.reply('✅ Yasaklı kelime listesi temizlendi.');
    }

    if (sub === 'medya-ekle' || sub === 'medya' || sub === 'medya-kanalı' || sub === 'medya-kanali') {
      const channel = message.mentions.channels.first() || (args[1] ? message.guild?.channels.cache.get(args[1]) : null);
      if (!channel) return message.reply('Kullanım: `.filter medya-ekle <#kanal>`');
      const media = parseList((config as any).mediaChannels || '[]');
      if (!media.includes(channel.id)) media.push(channel.id);
      await prisma.filterConfig.update({ where: { guildId }, data: { mediaChannels: JSON.stringify(media) } as any });
      invalidate();
      return message.reply(`✅ <#${channel.id}> medya kanalı olarak ayarlandı. Bu kanalda sadece görsel/medya paylaşılabilir.`);
    }
    if (sub === 'medya-sil' || sub === 'görsel-engel-kapat' || sub === 'gorsel-engel-kapat') {
      const channel = message.mentions.channels.first() || (args[1] ? message.guild?.channels.cache.get(args[1]) : null);
      if (!channel) return message.reply('Kullanım: `.filter medya-sil <#kanal>`');
      const media = parseList((config as any).mediaChannels || '[]').filter((id: string) => id !== channel.id);
      await prisma.filterConfig.update({ where: { guildId }, data: { mediaChannels: JSON.stringify(media) } as any });
      invalidate();
      return message.reply(`✅ <#${channel.id}> medya kanalı listesinden çıkarıldı.`);
    }
    if (sub === 'medya-liste') {
      const media = parseList((config as any).mediaChannels || '[]');
      return message.reply(media.length ? `📷 Medya kanalları: ${media.map((id: string) => `<#${id}>`).join(', ')}` : 'Medya kanalı ayarlı değil.');
    }

    return message.reply('Geçersiz alt komut. `.filter durum` ile ayarları görebilirsin. Alt komutlar: `küfür`, `reklam`, `caps`, `ceza`, `kelime-ekle`, `kelime-sil`, `sıfırla`, `medya-ekle`, `medya-sil`, `medya-liste`.');
  }
};

/** Her mesaj için filtreleri uygular; true = mesaj silindi/işlem yapıldı. */
export async function checkFilters(message: Message): Promise<boolean> {
  if (!message.guild || message.author.bot) return false;
  if (message.member?.permissions.has('ManageGuild') || message.member?.permissions.has('Administrator')) return false;

  const config = await getConfig(message.guildId!);

  const whitelist = parseList(config.whitelist);
  const memberRoles = [...(message.member?.roles.cache.keys() || [])];
  if (memberRoles.some(id => whitelist.includes(id))) return false;

  // Medya kanalı (görsel engel): sadece görsel/ek/video/sticker veya embed içeren mesajlara izin ver
  const mediaChannels = parseList((config as any).mediaChannels || '[]');
  if (mediaChannels.includes(message.channelId)) {
    const hasAttachment = message.attachments.size > 0;
    const hasEmbed = (message.embeds?.length || 0) > 0;
    const hasSticker = (message.stickers?.size || 0) > 0;
    const hasMediaLink = /https?:\/\/\S+\.(png|jpe?g|gif|webp|mp4|mov|webm)(\?\S*)?/i.test(message.content || '');
    if (!hasAttachment && !hasEmbed && !hasSticker && !hasMediaLink) {
      await message.delete().catch(() => {});
      const warn = await (message.channel as any).send({ content: `⚠️ ${message.author}, bu kanal sadece görsel/medya paylaşımı içindir.` }).catch(() => null);
      if (warn) setTimeout(() => warn.delete().catch(() => {}), 5000);
      return true;
    }
  }

  if (!message.content) return false;
  if (!config.badWordEnabled && !config.adEnabled && !config.capsEnabled && !config.bannedWords) return false;

  const normalized = message.content.toLocaleLowerCase('tr')
    .replace(/[.,!?;:'"()\[\]{}]/g, '')
    .replace(/ı/g, 'i').replace(/İ/g, 'i');

  let reason = '';

  if (config.badWordEnabled) {
    const found = DEFAULT_BAD_WORDS.some(word => {
      const w = word.replace(/ı/g, 'i');
      return new RegExp(`(^|\\s)${w}|${w}(\\s|$)|${w}`, 'i').test(normalized);
    });
    if (found) reason = 'Küfür';
  }

  if (!reason && config.adEnabled) {
    if (/discord\.gg\/\w+|https?:\/\/(?!.*(?:youtube\.com|youtu\.be|imgur\.com|tenor\.com|giphy\.com))/i.test(message.content)) {
      reason = 'Reklam / link';
    }
  }

  if (!reason && config.capsEnabled) {
    const letters = message.content.replace(/[^a-zA-ZğüşıöçĞÜŞİÖÇ]/g, '');
    if (letters.length >= 10) {
      const upper = letters.replace(/[^A-ZĞÜŞİÖÇ]/g, '').length;
      if (upper / letters.length > 0.7) reason = 'CapsLock';
    }
  }

  if (!reason) {
    const banned = parseList(config.bannedWords).map(w => w.toLocaleLowerCase('tr').replace(/ı/g, 'i'));
    if (banned.some(w => w && normalized.includes(w))) reason = 'Yasaklı kelime';
  }

  if (!reason) return false;

  await message.delete().catch(() => {});
  const warn = await (message.channel as any).send({ content: `⚠️ ${message.author}, mesajın filtreye takıldı: **${reason}**` }).catch(() => null);
  if (warn) setTimeout(() => warn.delete().catch(() => {}), 5000);

  if (config.action === 'mute') {
    await message.member?.timeout(10 * 60 * 1000, `Filtre: ${reason}`).catch(() => {});
  }
  return true;
}
