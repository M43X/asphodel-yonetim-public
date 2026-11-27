/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import {
  Client, Message, Interaction, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder,
  TextInputStyle, PermissionsBitField
} from 'discord.js';
import { prisma } from '../../database/prisma';
import { getGuildSettings } from '../utils/helpers';

/**
 * Modern .help paneli:
 * - Kategori seçme menüsü + hızlı erişim butonları
 * - Komut arama (modal), tüm komutlar görünümü, komut detayı
 * - Kullanıcının rol/Discord yetkisine göre filtreleme
 * - Panelden eklenen özel komutlar dahil
 */

const ROLE_LEVEL: Record<string, number> = { KURUCU: 4, YONETIM: 3, YT: 2, USER: 1 };
const HELP_TTL = 30 * 60 * 1000;
const BTN = 'help|';
const SELECT_ID = 'help_select:';
const MODAL_ID = 'help_search:';
const QUICK_KEYS = ['utility', 'moderation', 'administration', 'economy', 'music', 'custom', 'fun', 'rooms'];

const CATEGORIES = [
  { key: 'utility',        label: 'Yardımcı',      emoji: '🔧', color: 0x5865F2 },
  { key: 'moderation',     label: 'Moderasyon',    emoji: '🛡️', color: 0xED4245 },
  { key: 'administration', label: 'Yönetim',       emoji: '⚙️', color: 0x99AAF9 },
  { key: 'management',     label: 'Kayıt & Üye',   emoji: '📝', color: 0x57F287 },
  { key: 'levels',         label: 'Seviye',        emoji: '📈', color: 0xFEE75C },
  { key: 'roles',          label: 'Roller',        emoji: '🎭', color: 0xC084FC },
  { key: 'economy',        label: 'Ekonomi',       emoji: '💰', color: 0xF1C40F },
  { key: 'games',          label: 'Oyunlar',       emoji: '🎲', color: 0xE67E22 },
  { key: 'shop',           label: 'Market',        emoji: '🛒', color: 0x2ECC71 },
  { key: 'rooms',          label: 'Özel Oda',      emoji: '🚪', color: 0x1ABC9C },
  { key: 'music',          label: 'Müzik',         emoji: '🎵', color: 0xEB459E },
  { key: 'tickets',        label: 'Destek',        emoji: '🎫', color: 0x3498DB },
  { key: 'giveaways',      label: 'Çekiliş',       emoji: '🎁', color: 0xFF73B2 },
  { key: 'polls',          label: 'Anket',         emoji: '📊', color: 0x9B59B6 },
  { key: 'suggestions',    label: 'Öneri',         emoji: '💡', color: 0xF39C12 },
  { key: 'welcome',        label: 'Karşılama',     emoji: '👋', color: 0x00CED1 },
  { key: 'filters',        label: 'Filtreler',     emoji: '🚫', color: 0xE74C3C },
  { key: 'fun',            label: 'Eğlence',       emoji: '🎪', color: 0xFFA502 },
  { key: 'image',          label: 'Görsel',        emoji: '🖼️', color: 0x8E44AD },
  { key: 'afk',            label: 'AFK',           emoji: '💤', color: 0x95A5A6 },
  { key: 'custom',         label: 'Özel Komutlar', emoji: '🧩', color: 0x7289DA },
  { key: 'general',        label: 'Diğer',         emoji: '📦', color: 0x5865F2 },
];

type CommandInfo = {
  name: string;
  description: string;
  usage: string;
  category: string;
  roleCategory: string;
  permissions: string[];
  source: 'builtin' | 'panel';
};

type CategoryInfo = typeof CATEGORIES[number];
type HelpView = { embeds: EmbedBuilder[]; components: ActionRowBuilder<any>[] };

function getCategory(key: string): CategoryInfo {
  return CATEGORIES.find(c => c.key === key) || CATEGORIES[CATEGORIES.length - 1];
}

function normalize(text: string): string {
  return text.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/İ/g, 'i');
}

function roleIdsOf(member: any): string[] {
  const roles = member?.roles;
  if (!roles) return [];
  if (roles.cache && typeof roles.cache.keys === 'function') return [...roles.cache.keys()] as string[];
  if (Array.isArray(roles)) return roles as string[];
  return [];
}

function hasPermission(member: any, permission: string): boolean {
  const perms = member?.permissions;
  if (!perms) return false;
  if (typeof perms.has === 'function') return !!perms.has(permission as any);
  try {
    return new PermissionsBitField(BigInt(perms as any)).has(permission as any);
  } catch {
    return false;
  }
}

async function memberLevel(member: any, guildId: string): Promise<number> {
  if (hasPermission(member, 'Administrator')) return 4;
  const ids = roleIdsOf(member);
  if (!ids.length) return ROLE_LEVEL.USER;
  const roles = await prisma.botRole.findMany({
    where: { guildId, roleId: { in: ids } }
  }).catch(() => []);
  if (!roles.length) return ROLE_LEVEL.USER;
  return Math.max(...roles.map(r => ROLE_LEVEL[r.category] || 0));
}

function canUse(cmd: CommandInfo, member: any, level: number): boolean {
  const required = ROLE_LEVEL[cmd.roleCategory] ?? ROLE_LEVEL.USER;
  if (level < required) return false;
  return (cmd.permissions || []).every(p => hasPermission(member, p));
}

async function collectCommands(client: Client, guildId: string, prefix: string, member: any): Promise<CommandInfo[]> {
  const map: Map<string, any> = (client as any).commands || new Map();
  const level = await memberLevel(member, guildId);
  const seen = new Set<string>();
  const list: CommandInfo[] = [];

  for (const [, cmd] of map) {
    const name = String(cmd.name || '').toLocaleLowerCase('tr');
    if (!name || seen.has(name)) continue; // alias'ler aynı komutu işaret ediyor
    seen.add(name);

    const info: CommandInfo = {
      name,
      description: cmd.description || '-',
      usage: String(cmd.usage || `${prefix}${name}`).replace(/^\./, prefix),
      category: cmd.category || 'general',
      roleCategory: cmd.roleCategory || 'USER',
      permissions: Array.isArray(cmd.permissions) ? cmd.permissions : [],
      source: 'builtin'
    };
    if (canUse(info, member, level)) list.push(info);
  }

  const customs = await prisma.customCommand.findMany({
    where: { guildId },
    orderBy: { name: 'asc' }
  }).catch(() => []);

  for (const c of customs) {
    const name = String(c.name || '').toLocaleLowerCase('tr');
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const flat = String(c.response || '').replace(/\s+/g, ' ').trim();
    list.push({
      name,
      description: flat.length > 90 ? flat.slice(0, 90) + '…' : (flat || '-'),
      usage: `${prefix}${name}`,
      category: 'custom',
      roleCategory: 'USER',
      permissions: [],
      source: 'panel'
    });
  }

  return list;
}

function categoryCounts(list: CommandInfo[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const cmd of list) counts[cmd.category] = (counts[cmd.category] || 0) + 1;
  return counts;
}

function buildComponents(active: string, ts: number, counts: Record<string, number>, backKey?: string): ActionRowBuilder<any>[] {
  const available = CATEGORIES.filter(c => (counts[c.key] || 0) > 0).slice(0, 22);
  const activeCat = CATEGORIES.find(c => c.key === active);

  // Satır 1: kategori seçme menüsü (tüm kategoriler)
  const select = new StringSelectMenuBuilder()
    .setCustomId(`${SELECT_ID}${ts}`)
    .setPlaceholder(activeCat ? `${activeCat.emoji} ${activeCat.label}` : '📂 Kategori seç...')
    .addOptions([
      { label: '🏠 Ana Sayfa', value: 'home', description: 'Genel bakış ve istatistikler' },
      ...available.map(c => ({
        label: `${c.emoji} ${c.label}`,
        value: c.key,
        description: `${counts[c.key]} komut`
      })),
      { label: '📜 Tüm Komutlar', value: 'all', description: 'Tek ekranda tüm liste' }
    ]);

  const rows: ActionRowBuilder<any>[] = [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)
  ];

  // Satır 2: kontrol butonları
  const controls: ButtonBuilder[] = [
    new ButtonBuilder().setCustomId(`${BTN}home|${ts}`).setLabel('Ana Sayfa').setEmoji('🏠')
      .setStyle(active === 'home' ? ButtonStyle.Primary : ButtonStyle.Secondary)
  ];
  if (backKey) {
    controls.push(new ButtonBuilder().setCustomId(`${BTN}cat:${backKey}|${ts}`).setLabel('Geri').setEmoji('◀')
      .setStyle(ButtonStyle.Secondary));
  }
  controls.push(
    new ButtonBuilder().setCustomId(`${BTN}search|${ts}`).setLabel('Komut Ara').setEmoji('🔍')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${BTN}all|${ts}`).setLabel('Tümü').setEmoji('📜')
      .setStyle(active === 'all' ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${BTN}close|${ts}`).setLabel('Kapat').setEmoji('🗑️')
      .setStyle(ButtonStyle.Danger)
  );
  rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(...controls));

  // Satır 3+: sık kullanılan kategoriler için hızlı butonlar
  const quick = QUICK_KEYS
    .map(key => available.find(c => c.key === key))
    .filter((c): c is CategoryInfo => !!c);
  for (let i = 0; i < quick.length; i += 5) {
    rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
      ...quick.slice(i, i + 5).map(c => new ButtonBuilder()
        .setCustomId(`${BTN}${c.key}|${ts}`)
        .setLabel(c.label)
        .setEmoji(c.emoji)
        .setStyle(active === c.key ? ButtonStyle.Primary : ButtonStyle.Secondary))
    ));
  }

  return rows;
}

function chunkLines(lines: string[], maxLength = 900): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const line of lines) {
    if (current && current.length + line.length > maxLength) {
      chunks.push(current);
      current = '';
    }
    current += line;
  }
  if (current) chunks.push(current);
  return chunks;
}

function roleIcon(role: string): string {
  if (role === 'KURUCU') return '👑';
  if (role === 'YONETIM') return '🛡️';
  if (role === 'YT') return '⭐';
  return '';
}

function commandLine(cmd: CommandInfo, prefix: string): string {
  const tag = roleIcon(cmd.roleCategory);
  const badge = cmd.source === 'panel' ? '🧩' : '';
  return `\`${prefix}${cmd.name}\` — ${(cmd.description || '-').slice(0, 110)} ${tag}${badge}\n`;
}

function buildOverview(list: CommandInfo[], prefix: string, ts: number, counts: Record<string, number>): HelpView {
  const embed = new EmbedBuilder()
    .setTitle('✨ ASPHODEL · Komut Merkezi')
    .setDescription(
      `Sunucunda **${list.length} kullanılabilir komut** var.\n` +
      'Aşağıdan bir kategori seç, **Komut Ara** ile arama yap veya **Tümü** ile hepsini gör.\n' +
      `Detay için: \`${prefix}help <komut>\``
    )
    .setColor(0x5865F2)
    .setFooter({ text: `Prefix: ${prefix} • Menü 30 dakika geçerlidir • Yetkine göre filtrelendi` })
    .setTimestamp();

  for (const cat of CATEGORIES) {
    const count = counts[cat.key] || 0;
    if (!count) continue;
    const examples = list.filter(c => c.category === cat.key).slice(0, 3).map(c => `\`${prefix}${c.name}\``).join(' ');
    embed.addFields({ name: `${cat.emoji} ${cat.label}`, value: `\`${count}\` komut\n${examples}`, inline: true });
  }

  const starters = ['ping', 'help', 'rank', 'bakiye', 'daily', 'play']
    .filter(n => list.some(c => c.name === n))
    .slice(0, 5)
    .map(n => `\`${prefix}${n}\``)
    .join('  ');
  if (starters) embed.addFields({ name: '🚀 Hızlı Başlangıç', value: starters, inline: false });

  return { embeds: [embed], components: buildComponents('home', ts, counts) };
}

function buildCategory(key: string, list: CommandInfo[], prefix: string, ts: number, counts: Record<string, number>): HelpView {
  const cat = getCategory(key);
  const commands = list.filter(c => c.category === cat.key);
  const chunks = chunkLines(commands.map(c => commandLine(c, prefix)));

  const embed = new EmbedBuilder()
    .setTitle(`${cat.emoji} ${cat.label}`)
    .setDescription(
      commands.length
        ? `**${commands.length} komut** • Detay için \`${prefix}help <komut>\`\n👑 KURUCU · 🛡️ YÖNETİM · ⭐ YT · 🧩 Panel komutu`
        : 'Bu kategoride kullanabileceğin komut yok.'
    )
    .setColor(cat.color)
    .setFooter({ text: `Prefix: ${prefix} • Yetkine göre filtrelendi` })
    .setTimestamp();

  chunks.forEach((value, index) => {
    embed.addFields({ name: index === 0 ? 'Komutlar' : `Komutlar (${index + 1})`, value });
  });

  return { embeds: [embed], components: buildComponents(cat.key, ts, counts) };
}

function buildDetail(cmd: CommandInfo, prefix: string, ts: number, counts: Record<string, number>): HelpView {
  const cat = getCategory(cmd.category);
  const embed = new EmbedBuilder()
    .setTitle(`📖 ${prefix}${cmd.name}`)
    .setDescription(cmd.description || '-')
    .addFields(
      { name: 'Kullanım', value: `\`${cmd.usage}\``, inline: false },
      { name: 'Kategori', value: `${cat.emoji} ${cat.label}`, inline: true },
      { name: 'Gerekli Rol', value: `${roleIcon(cmd.roleCategory)} \`${cmd.roleCategory || 'USER'}\``, inline: true },
      { name: 'Kaynak', value: cmd.source === 'panel' ? '🧩 Web paneli' : '🤖 Yerleşik komut', inline: true }
    )
    .setColor(cat.color)
    .setFooter({ text: `Prefix: ${prefix}` })
    .setTimestamp();

  if (cmd.permissions.length) {
    embed.addFields({ name: 'Discord İzni', value: cmd.permissions.map(p => `\`${p}\``).join(', '), inline: false });
  }

  return { embeds: [embed], components: buildComponents(cat.key, ts, counts, cat.key) };
}

function buildAll(list: CommandInfo[], prefix: string, ts: number, counts: Record<string, number>): HelpView {
  const embeds: EmbedBuilder[] = [];
  let current = new EmbedBuilder()
    .setTitle('📜 Tüm Komutlar')
    .setColor(0x5865F2)
    .setTimestamp();
  let used = 0;

  for (const cat of CATEGORIES) {
    const cmds = list.filter(c => c.category === cat.key);
    if (!cmds.length) continue;
    const value = cmds.map(c => commandLine(c, prefix)).join('').slice(0, 900);
    if (used + value.length > 4200) {
      embeds.push(current);
      current = new EmbedBuilder().setTitle('📜 Tüm Komutlar (devam)').setColor(0x5865F2).setTimestamp();
      used = 0;
    }
    current.addFields({ name: `${cat.emoji} ${cat.label} (${cmds.length})`, value });
    used += value.length + cat.label.length;
  }

  embeds.push(current);
  embeds.slice(0, 10).forEach((e, i) => {
    e.setFooter({ text: `Toplam ${list.length} komut • Prefix: ${prefix} • Sayfa ${i + 1}/${Math.min(embeds.length, 10)}` });
  });

  return { embeds: embeds.slice(0, 10), components: buildComponents('all', ts, counts) };
}

function buildSearch(query: string, list: CommandInfo[], prefix: string, ts: number, counts: Record<string, number>): HelpView {
  const q = normalize(query);
  const matches = list
    .filter(c => normalize(`${c.name} ${c.description}`).includes(q))
    .slice(0, 12);

  const embed = new EmbedBuilder()
    .setTitle(`🔍 "${query}" için sonuçlar`)
    .setDescription(matches.length ? `${matches.length} sonuç bulundu.` : 'Eşleşen komut bulunamadı.')
    .setColor(matches.length ? 0x57F287 : 0xED4245)
    .setFooter({ text: `Prefix: ${prefix}` })
    .setTimestamp();

  for (const c of matches) {
    embed.addFields({
      name: `\`${prefix}${c.name}\``,
      value: `${c.description} • ${getCategory(c.category).label}${c.permissions.length ? ' • 🔒 izin gerekli' : ''}`,
      inline: false
    });
  }

  return { embeds: [embed], components: buildComponents('home', ts, counts) };
}

function polish(embeds: EmbedBuilder[], client: Client, guildId: string): EmbedBuilder[] {
  const first = embeds[0];
  if (!first) return embeds;
  const avatar = client.user?.displayAvatarURL({ size: 128 });
  if (avatar) first.setThumbnail(avatar);
  const guild = client.guilds.cache.get(guildId);
  if (guild) first.setAuthor({ name: guild.name, iconURL: guild.iconURL({ size: 64 }) || undefined });
  return embeds;
}

function expired(ts: number, interaction: any): boolean {
  if (Number.isFinite(ts) && Date.now() - ts <= HELP_TTL) return false;
  interaction.reply({
    content: 'Bu yardım menüsünün süresi doldu. Yeni bir menü için `.help` yazın.',
    ephemeral: true
  }).catch(() => {});
  return true;
}

/** .help komutu tarafından çağrılır. */
export async function showHelp(message: Message, args: string[]): Promise<void> {
  const guildId = message.guildId!;
  const prefix = (await getGuildSettings(guildId))?.prefix || '.';
  const list = await collectCommands(message.client, guildId, prefix, message.member);
  const counts = categoryCounts(list);
  const ts = Date.now();

  if (args[0]) {
    const name = args[0].toLocaleLowerCase('tr');
    const cmd = list.find(c => c.name.toLocaleLowerCase('tr') === name);
    if (!cmd) {
      // Liste/uyarı hiçbir zaman düz metin olarak basılmaz; her şey embed panelidir.
      const warn = new EmbedBuilder()
        .setTitle('❌ Komut bulunamadı')
        .setDescription(
          `\`${args[0]}\` bulunamadı veya bu komutu kullanma yetkin yok.\n` +
          `Paneli açmak için \`${prefix}help\` yaz.`
        )
        .setColor(0xED4245)
        .setTimestamp();
      await message.reply({ embeds: [warn] });
      return;
    }
    const view = buildDetail(cmd, prefix, ts, counts);
    await message.reply({ embeds: polish(view.embeds, message.client, guildId), components: view.components });
    return;
  }

  const view = buildOverview(list, prefix, ts, counts);
  await message.reply({ embeds: polish(view.embeds, message.client, guildId), components: view.components });
}

/** Buton, menü ve arama modalı etkileşimlerini yönetir. */
export function setupHelpUI(client: Client) {
  client.on('interactionCreate', async (interaction: Interaction) => {
    try {
      // ---------- Butonlar ----------
      if (interaction.isButton()) {
        if (!interaction.customId.startsWith(BTN)) return;
        const [, action, tsRaw] = interaction.customId.split('|');
        const ts = Number(tsRaw);
        if (expired(ts, interaction)) return;

        if (action === 'close') {
          await interaction.update({ components: [] }).catch(() => {});
          return;
        }
        if (action === 'search') {
          await interaction.showModal(new ModalBuilder()
            .setCustomId(`${MODAL_ID}${ts}`)
            .setTitle('Komut Ara')
            .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
              new TextInputBuilder()
                .setCustomId('query')
                .setLabel('Komut adı veya açıklama')
                .setPlaceholder('örn. ban, müzik, ekonomi')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(50)
            )));
          return;
        }

        const guildId = interaction.guildId!;
        const prefix = (await getGuildSettings(guildId))?.prefix || '.';
        const list = await collectCommands(client, guildId, prefix, interaction.member);
        const counts = categoryCounts(list);

        let view: HelpView;
        if (action === 'home') view = buildOverview(list, prefix, ts, counts);
        else if (action === 'all') view = buildAll(list, prefix, ts, counts);
        else if (action.startsWith('cat:')) view = buildCategory(action.slice(4), list, prefix, ts, counts);
        else if (CATEGORIES.some(c => c.key === action)) view = buildCategory(action, list, prefix, ts, counts);
        else {
          await interaction.reply({ content: 'Bu menü artık geçersiz. `.help` ile yeniden açın.', ephemeral: true }).catch(() => {});
          return;
        }

        await interaction.update({ embeds: polish(view.embeds, client, guildId), components: view.components });
        return;
      }

      // ---------- Kategori seçme menüsü ----------
      if (interaction.isStringSelectMenu()) {
        if (!interaction.customId.startsWith(SELECT_ID)) return;
        const ts = Number(interaction.customId.slice(SELECT_ID.length));
        if (expired(ts, interaction)) return;

        const value = interaction.values[0];
        if (value === 'close') {
          await interaction.update({ components: [] }).catch(() => {});
          return;
        }

        const guildId = interaction.guildId!;
        const prefix = (await getGuildSettings(guildId))?.prefix || '.';
        const list = await collectCommands(client, guildId, prefix, interaction.member);
        const counts = categoryCounts(list);

        const view = value === 'home' ? buildOverview(list, prefix, ts, counts)
          : value === 'all' ? buildAll(list, prefix, ts, counts)
          : buildCategory(value, list, prefix, ts, counts);

        await interaction.update({ embeds: polish(view.embeds, client, guildId), components: view.components });
        return;
      }

      // ---------- Arama modalı ----------
      if (interaction.isModalSubmit()) {
        if (!interaction.customId.startsWith(MODAL_ID)) return;
        const ts = Number(interaction.customId.slice(MODAL_ID.length));
        if (expired(ts, interaction)) return;

        const query = interaction.fields.getTextInputValue('query').trim();
        const guildId = interaction.guildId!;
        const prefix = (await getGuildSettings(guildId))?.prefix || '.';
        const list = await collectCommands(client, guildId, prefix, interaction.member);
        const counts = categoryCounts(list);
        const view = buildSearch(query, list, prefix, ts, counts);

        await interaction.reply({
          embeds: polish(view.embeds, client, guildId),
          components: view.components,
          ephemeral: true
        });
      }
    } catch (error) {
      console.error('Help paneli etkileşim hatası:', error);
      const anyInt: any = interaction;
      if (!anyInt.replied && !anyInt.deferred) {
        await anyInt.reply({ content: 'Yardım paneli güncellenemedi.', ephemeral: true }).catch(() => {});
      }
    }
  });
}
