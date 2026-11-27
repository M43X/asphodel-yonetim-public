/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import {
  Client, Message, GuildMember, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle, Interaction, PermissionFlagsBits, TextChannel
} from 'discord.js';
import { prisma } from '../../database/prisma';
import { logCommand } from '../utils/helpers';

async function getConfig(guildId: string) {
  let cfg = await (prisma as any).registerConfig.findUnique({ where: { guildId } }).catch(() => null);
  if (!cfg) {
    cfg = await (prisma as any).registerConfig.create({ data: { guildId, enabled: false, updatedAt: new Date().toISOString() } }).catch(() => null);
  }
  return cfg as any;
}

async function saveConfig(guildId: string, data: any) {
  return (prisma as any).registerConfig.upsert({
    where: { guildId },
    update: { ...data, updatedAt: new Date().toISOString() },
    create: { guildId, enabled: false, ...data, updatedAt: new Date().toISOString() }
  });
}

function roleMention(id?: string | null) {
  return id ? `<@&${id}>` : 'Ayarlı değil';
}
function channelMention(id?: string | null) {
  return id ? `<#${id}>` : 'Ayarlı değil';
}

export const kayitSistemi = {
  name: 'kayıt-sistemi',
  description: 'Rimuru tarzı kayıt (kız/erkek) sistemini yapılandırır',
  usage: '.kayıt-sistemi <durum|aç|kapat|kanal|yetkili|erkek|kız|user|kayıtsız|isim|log|tag|mesaj> ...',
  category: 'management',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const sub = (args[0] || 'durum').toLocaleLowerCase('tr');
    const cfg = await getConfig(guildId);

    if (sub === 'durum') {
      const embed = new EmbedBuilder()
        .setTitle('📝 Kayıt Sistemi Ayarları')
        .addFields(
          { name: 'Durum', value: cfg?.enabled ? 'Açık' : 'Kapalı', inline: true },
          { name: 'Kayıt Kanalı', value: channelMention(cfg?.channelId), inline: true },
          { name: 'Yetkili Rolü', value: roleMention(cfg?.staffRoleId), inline: true },
          { name: 'Erkek Rolü', value: roleMention(cfg?.maleRoleId), inline: true },
          { name: 'Kız Rolü', value: roleMention(cfg?.femaleRoleId), inline: true },
          { name: 'User Rolü', value: roleMention(cfg?.userRoleId), inline: true },
          { name: 'Kayıtsız Rolü', value: roleMention(cfg?.unregisteredRoleId), inline: true },
          { name: 'Kayıtsız İsmi', value: cfg?.unregisteredName ? `\`${cfg.unregisteredName}\`` : '`İsim | Yaş` (varsayılan)', inline: true },
          { name: 'Log Kanalı', value: channelMention(cfg?.logChannelId), inline: true },
          { name: 'Tag', value: cfg?.tag ? `\`${cfg.tag}\`` : 'Ayarlı değil', inline: true },
          { name: 'Hoş Geldin Mesajı', value: (cfg?.welcomeMessage || 'Varsayılan').slice(0, 200), inline: false }
        )
        .setColor(0x5865F2);
      return message.reply({ embeds: [embed] });
    }

    if (sub === 'aç' || sub === 'ac' || sub === 'aktif') {
      const missing: string[] = [];
      if (!cfg?.channelId) missing.push('kayıt kanalı');
      if (!cfg?.staffRoleId) missing.push('yetkili rolü');
      if (!cfg?.maleRoleId) missing.push('erkek rolü');
      if (!cfg?.femaleRoleId) missing.push('kız rolü');
      if (!cfg?.unregisteredRoleId) missing.push('kayıtsız rolü');
      if (missing.length) return message.reply(`❌ Sistem açılmadan önce şu ayarlar gerekli: **${missing.join(', ')}**. Önce ilgili alt komutlarla ayarlayın.`);
      await saveConfig(guildId, { enabled: true });
      return message.reply('✅ Kayıt sistemi açıldı. Yeni üyeler kayıt kanalında butonlarla kaydedilebilir.');
    }

    if (sub === 'kapat' || sub === 'kapa' || sub === 'pasif' || sub === 'sıfırla' || sub === 'sifirla') {
      await saveConfig(guildId, { enabled: false });
      return message.reply('✅ Kayıt sistemi kapatıldı.');
    }

    const pickId = (mention?: any, raw?: string) => mention?.id || (raw && /^\d{15,20}$/.test(raw) ? raw : null);

    if (sub === 'kanal') {
      const ch = message.mentions.channels.first() as TextChannel | undefined;
      const id = pickId(ch, args[1]);
      if (!id) return message.reply('Kullanım: `.kayıt-sistemi kanal <#kanal>`');
      await saveConfig(guildId, { channelId: id });
      return message.reply(`✅ Kayıt kanalı ${channelMention(id)} olarak ayarlandı.`);
    }
    if (sub === 'yetkili') {
      const role = message.mentions.roles.first();
      const id = pickId(role, args[1]);
      if (!id) return message.reply('Kullanım: `.kayıt-sistemi yetkili <@rol>`');
      await saveConfig(guildId, { staffRoleId: id });
      return message.reply(`✅ Kayıt yetkili rolü ${roleMention(id)} olarak ayarlandı.`);
    }
    if (sub === 'erkek') {
      const role = message.mentions.roles.first();
      const id = pickId(role, args[1]);
      if (!id) return message.reply('Kullanım: `.kayıt-sistemi erkek <@rol>`');
      await saveConfig(guildId, { maleRoleId: id });
      return message.reply(`✅ Erkek rolü ${roleMention(id)} olarak ayarlandı.`);
    }
    if (sub === 'kız' || sub === 'kiz') {
      const role = message.mentions.roles.first();
      const id = pickId(role, args[1]);
      if (!id) return message.reply('Kullanım: `.kayıt-sistemi kız <@rol>`');
      await saveConfig(guildId, { femaleRoleId: id });
      return message.reply(`✅ Kız rolü ${roleMention(id)} olarak ayarlandı.`);
    }
    if (sub === 'user' || sub === 'üye' || sub === 'uye' || sub === 'kullanıcı' || sub === 'kullanci') {
      const role = message.mentions.roles.first();
      const id = pickId(role, args[1]);
      if (!id) return message.reply('Kullanım: `.kayıt-sistemi user <@rol>`');
      await saveConfig(guildId, { userRoleId: id });
      return message.reply(`✅ User rolü ${roleMention(id)} olarak ayarlandı. Kayıt olunan üyelere erkek/kız rolüyle birlikte verilecek.`);
    }
    if (sub === 'kayıtsız' || sub === 'kayitsiz') {
      const role = message.mentions.roles.first();
      const id = pickId(role, args[1]);
      if (!id) return message.reply('Kullanım: `.kayıt-sistemi kayıtsız <@rol>`');
      await saveConfig(guildId, { unregisteredRoleId: id });
      return message.reply(`✅ Kayıtsız rolü ${roleMention(id)} olarak ayarlandı.`);
    }
    if (sub === 'isim' || sub === 'isim-ayar' || sub === 'kayıtsız-isim' || sub === 'kayitsiz-isim') {
      const off = ['kapat', 'off', 'yok', 'sıfırla', 'sifirla', 'varsayılan', 'varsayilan'].includes((args[1] || '').toLocaleLowerCase('tr'));
      const text = off ? null : args.slice(1).join(' ').trim().slice(0, 60) || null;
      if (!off && !text) return message.reply('Kullanım: `.kayıt-sistemi isim <şablon|varsayılan>` (Değişkenler: {user}, {username}, {tag}, {guild}, {count})');
      await saveConfig(guildId, { unregisteredName: text });
      return message.reply(text
        ? `✅ Kayıtsız isim şablonu \`${text}\` olarak ayarlandı. Yeni gelenler ve \`.kayıtsız\` ile kayıtsız yapılan üyeler bu ismi alacak.`
        : '✅ Kayıtsız isim şablonu varsayılan değere (\`İsim | Yaş\`) döndürüldü.');
    }
    if (sub === 'log') {
      const off = ['kapat', 'off', 'yok', 'sıfırla', 'sifirla'].includes((args[1] || '').toLocaleLowerCase('tr'));
      const ch = message.mentions.channels.first() as TextChannel | undefined;
      const id = off ? null : pickId(ch, args[1]);
      if (!id && !off) return message.reply('Kullanım: `.kayıt-sistemi log <#kanal|kapat>`');
      await saveConfig(guildId, { logChannelId: id });
      return message.reply(id ? `✅ Kayıt log kanalı ${channelMention(id)} olarak ayarlandı.` : '✅ Kayıt log kanalı kapatıldı.');
    }
    if (sub === 'tag') {
      const off = ['kapat', 'off', 'yok', 'sıfırla', 'sifirla'].includes((args[1] || '').toLocaleLowerCase('tr'));
      const tag = off ? null : args.slice(1).join(' ').trim().slice(0, 20) || null;
      if (!off && !tag) return message.reply('Kullanım: `.kayıt-sistemi tag <tag|kapat>`');
      await saveConfig(guildId, { tag });
      return message.reply(tag ? `✅ Kayıt tagı \`${tag}\` olarak ayarlandı.` : '✅ Kayıt tagı kaldırıldı.');
    }
    if (sub === 'mesaj') {
      const off = ['kapat', 'off', 'sıfırla', 'sifirla', 'varsayılan', 'varsayilan'].includes((args[1] || '').toLocaleLowerCase('tr'));
      const text = off ? null : args.slice(1).join(' ').trim().slice(0, 1000) || null;
      if (!off && !text) return message.reply('Kullanım: `.kayıt-sistemi mesaj <metin|varsayılan>` (Değişkenler: {user}, {guild}, {count})');
      await saveConfig(guildId, { welcomeMessage: text });
      return message.reply(text ? '✅ Kayıt karşılama mesajı güncellendi.' : '✅ Kayıt karşılama mesajı varsayılana döndürüldü.');
    }

    // Kısa kurulum yardımı
    if (sub === 'yardım' || sub === 'help') {
      return message.reply(
        '📝 **Kayıt Sistemi Kurulumu**\n' +
        '1) `.kayıt-sistemi kanal #kayıt`\n' +
        '2) `.kayıt-sistemi yetkili @KayıtYetkilisi`\n' +
        '3) `.kayıt-sistemi erkek @Erkek`\n' +
        '4) `.kayıt-sistemi kız @Kız`\n' +
        '5) `.kayıt-sistemi kayıtsız @Kayıtsız`\n' +
        '6) (Opsiyonel) `.kayıt-sistemi user @User` — kayıt olan herkese erkek/kız rolüyle birlikte verilir\n' +
        '7) (Opsiyonel) `.kayıt-sistemi isim <şablon>` — yeni gelen/kayıtsız ismi (varsayılan: `İsim | Yaş`)\n' +
        '8) (Opsiyonel) `.kayıt-sistemi log #log` / `.kayıt-sistemi tag <tag>`\n' +
        '9) `.kayıt-sistemi aç`\n\n' +
        'Sistem açıldığında yeni üyeler kayıt kanalında butonlarla (Kız/Erkek) kaydedilir. `.kayıt [@üye]` ile butonlu panel manuel gönderilir. `.kayıtsız @üye` ile tüm roller alınıp kayıtsız rolü verilir. Yeni gelen ve kayıtsız yapılan üyelerin ismi `.kayıt-sistemi isim` şablonuna göre ayarlanır.'
      );
    }

    return message.reply('Kullanım: `.kayıt-sistemi <durum|aç|kapat|kanal|yetkili|erkek|kız|user|kayıtsız|isim|log|tag|mesaj|yardım>`');
  }
};

export const kayitSistemiKapat = {
  name: 'kayıt-sistemi-kapat',
  description: 'Kayıt sistemini kapatır',
  usage: '.kayıt-sistemi-kapat',
  category: 'management',
  roleCategory: 'YONETIM',
  permissions: ['ManageGuild'],
  execute: async (message: Message) => {
    await saveConfig(message.guildId!, { enabled: false });
    await message.reply('✅ Kayıt sistemi kapatıldı.');
  }
};

async function sendRegisterLog(guild: any, cfg: any, text: string) {
  if (!cfg?.logChannelId) return;
  const ch = guild.channels.cache.get(cfg.logChannelId);
  if (ch?.isTextBased()) await (ch as any).send(text).catch(() => {});
}

/**
 * Kayıtsız isim şablonunu üyeye uygular.
 * Sunucuya katılımda ve `.kayıtsız` komutunda aynı helper kullanılır.
 */
export async function applyUnregisteredNickname(member: GuildMember, cfg: any): Promise<boolean> {
  if (member.user.bot) return false;

  const template = String(cfg?.unregisteredName || 'İsim | Yaş');
  const nick = template
    .replace(/\{user\}/g, `${member}`)
    .replace(/\{username\}/g, member.user.username)
    .replace(/\{name\}/g, member.user.username)
    .replace(/\{tag\}/g, member.user.tag)
    .replace(/\{guild\}/g, member.guild.name)
    .replace(/\{count\}/g, String(member.guild.memberCount))
    .trim()
    .slice(0, 32);

  if (!nick) return false;

  try {
    await member.setNickname(nick, 'Kayıtsız isim ayarı');
    return true;
  } catch {
    return false;
  }
}

/** Butonlu kayıt panelinin embed + butonlarını oluşturur (join ve .kayıt ortak kullanır) */
export function buildRegisterPanel(member: GuildMember, cfg: any) {
  const defaultMsg = `Hoş geldin ${member}! Sunucumuza katıldın.\nKayıt olmak için aşağıdaki butonları kullanabilirsin.`;
  const msgText = (cfg.welcomeMessage || defaultMsg)
    .replace(/\{user\}/g, `${member}`)
    .replace(/\{username\}/g, member.user.username)
    .replace(/\{tag\}/g, member.user.tag)
    .replace(/\{guild\}/g, member.guild.name)
    .replace(/\{count\}/g, String(member.guild.memberCount));

  const embed = new EmbedBuilder()
    .setTitle(`👋 ${member.guild.name} Sunucusuna Hoş Geldin`)
    .setDescription(msgText)
    .setColor(0x5865F2)
    .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
    .setTimestamp();

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`reg_female:${member.id}`).setLabel('Kız Kayıt').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`reg_male:${member.id}`).setLabel('Erkek Kayıt').setStyle(ButtonStyle.Primary)
  );

  return { content: `${member}`, embeds: [embed], components: [row] };
}

export function setupRegisterSystem(client: Client) {
  // Üye katılımında kayıt akışı
  client.on('guildMemberAdd', async (member: GuildMember) => {
    try {
      const cfg = await getConfig(member.guild.id);
      if (!cfg?.enabled || !cfg.channelId) return;

      // Kayıtsız rol ve varsayılan isim
      if (cfg.unregisteredRoleId) {
        const role = member.guild.roles.cache.get(cfg.unregisteredRoleId);
        if (role) await member.roles.add(role).catch(() => {});
      }
      await applyUnregisteredNickname(member, cfg);

      const channel = member.guild.channels.cache.get(cfg.channelId);
      if (!channel?.isTextBased()) return;

      await (channel as any).send(buildRegisterPanel(member, cfg)).catch(() => {});
    } catch (e) {
      console.error('Kayıt sistemi join hatası:', e);
    }
  });

  // Buton ve modal etkileşimleri
  client.on('interactionCreate', async (interaction: Interaction) => {
    try {
      if (interaction.isButton()) {
        const [kind, targetId] = interaction.customId.split(':');
        console.log('[KAYIT-DEBUG] buton=', interaction.customId, 'user=', interaction.user.id, 'guild=', !!interaction.guild, 'member=', !!interaction.member);
        if (kind !== 'reg_female' && kind !== 'reg_male') return;
        if (!interaction.guild) return;

        const cfg = await getConfig(interaction.guild.id);
        console.log('[KAYIT-DEBUG] enabled=', cfg?.enabled, 'staffRole=', cfg?.staffRoleId);
        if (!cfg?.enabled) {
          return interaction.reply({ content: 'Kayıt sistemi şu anda kapalı.', ephemeral: true });
        }
        // Yetkili kontrolü
        const member: any = (interaction.member as any) ?? await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
        if (!member) {
          return interaction.reply({ content: 'Üye bilgisi alınamadı, lütfen tekrar dene.', ephemeral: true });
        }
        const isStaff = cfg.staffRoleId && (member.roles?.cache?.has(cfg.staffRoleId) || member.roles?.includes?.(cfg.staffRoleId));
        const perms: any = (interaction as any).memberPermissions ?? member.permissions;
        const isAdmin = perms?.has?.(PermissionFlagsBits.ManageGuild) || perms?.has?.(PermissionFlagsBits.Administrator);
        console.log('[KAYIT-DEBUG] yetki=', { isStaff: !!isStaff, isAdmin: !!isAdmin, roles: member.roles?.cache?.map?.((r: any) => r.id) ?? member.roles });
        if (!isStaff && !isAdmin) {
          return interaction.reply({ content: 'Bu işlemi yapmak için kayıt yetkilisi olmalısın.', ephemeral: true });
        }

        const target = await interaction.guild.members.fetch(targetId).catch(() => null);
        if (!target) {
          return interaction.reply({ content: 'Kayıt edilecek üye bulunamadı (sunucudan ayrılmış olabilir).', ephemeral: true });
        }

        const modal = new ModalBuilder()
          .setCustomId(`reg_modal:${kind}:${targetId}`)
          .setTitle(kind === 'reg_female' ? 'Kız Kayıt' : 'Erkek Kayıt');

        const nameInput = new TextInputBuilder()
          .setCustomId('reg_name')
          .setLabel('İsim')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Örn: Ahmet')
          .setRequired(true)
          .setMinLength(2)
          .setMaxLength(32);

        const ageInput = new TextInputBuilder()
          .setCustomId('reg_age')
          .setLabel('Yaş (opsiyonel)')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Örn: 18 — boş bırakılabilir')
          .setRequired(false)
          .setMaxLength(3);

        const referralInput = new TextInputBuilder()
          .setCustomId('reg_ref')
          .setLabel('Referans kodu (opsiyonel)')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Arkadaşı referans kodu verdiyse yaz')
          .setRequired(false)
          .setMaxLength(8);

        modal.addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(nameInput),
          new ActionRowBuilder<TextInputBuilder>().addComponents(ageInput),
          new ActionRowBuilder<TextInputBuilder>().addComponents(referralInput)
        );

        await interaction.showModal(modal);
        return;
      }

      if (interaction.isModalSubmit()) {
        const parts = interaction.customId.split(':');
        if (parts[0] !== 'reg_modal') return;
        const [, kind, targetId] = parts;
        if (!interaction.guild) return;

        const cfg = await getConfig(interaction.guild.id);
        if (!cfg?.enabled) {
          return interaction.reply({ content: 'Kayıt sistemi şu anda kapalı.', ephemeral: true });
        }

        const target = await interaction.guild.members.fetch(targetId).catch(() => null);
        if (!target) {
          return interaction.reply({ content: 'Kayıt edilecek üye bulunamadı.', ephemeral: true });
        }

        const name = interaction.fields.getTextInputValue('reg_name').trim().slice(0, 30);
        const age = interaction.fields.getTextInputValue('reg_age').trim().slice(0, 3);
        const referralCode = interaction.fields.getTextInputValue('reg_ref').trim().toUpperCase();
        if (!name) return interaction.reply({ content: 'Geçerli bir isim girmelisin.', ephemeral: true });

        const tag = cfg.tag ? String(cfg.tag) : '';
        const nickBase = age ? `${name} | ${age}` : name;
        const nick = (tag ? `${tag} ${nickBase}` : nickBase).slice(0, 32);
        const genderRoleId = kind === 'reg_female' ? cfg.femaleRoleId : cfg.maleRoleId;

        try {
          await target.setNickname(nick, `Kayıt: ${interaction.user.tag}`).catch(() => {});
          if (genderRoleId) {
            const gRole = interaction.guild.roles.cache.get(genderRoleId);
            if (gRole) await target.roles.add(gRole).catch(() => {});
          }
          if (cfg.userRoleId) {
            const userRole = interaction.guild.roles.cache.get(cfg.userRoleId);
            if (userRole) await target.roles.add(userRole).catch(() => {});
          }
          if (cfg.unregisteredRoleId) {
            const uRole = interaction.guild.roles.cache.get(cfg.unregisteredRoleId);
            if (uRole && target.roles.cache.has(uRole.id)) await target.roles.remove(uRole).catch(() => {});
          }

          // Veritabanına kayıt: hata yutulmaz, aşağıdaki başarı mesajı yalnızca gerçek kayıtta gönderilir.
          await (prisma as any).member.upsert({
            where: { guildId_userId: { guildId: interaction.guild.id, userId: target.id } },
            update: { userName: target.user.tag },
            create: { guildId: interaction.guild.id, userId: target.id, userName: target.user.tag, registeredBy: interaction.user.id }
          });

          // Verilen referans kodu geçerliyse davet ilişkisini kaydet (kendine referans / tekrar kayıt engelli).
          if (referralCode) {
            const referrer: any = await (prisma as any).member.findFirst({
              where: { guildId: interaction.guild.id, referralCode }
            });
            if (referrer && referrer.userId !== target.id) {
              const existing = await (prisma as any).referral.findFirst({
                where: { guildId: interaction.guild.id, referredId: target.id }
              });
              if (!existing) {
                await (prisma as any).referral.create({
                  data: {
                    guildId: interaction.guild.id,
                    referrerId: referrer.userId,
                    referredId: target.id,
                    createdAt: new Date().toISOString()
                  }
                });
              }
            }
          }

          await interaction.reply({ content: `✅ ${target} başarıyla ${kind === 'reg_female' ? 'kız' : 'erkek'} olarak kaydedildi. (\`${nick}\`)`, ephemeral: true });
          await sendRegisterLog(interaction.guild, cfg, `📝 ${target.user.tag} (${target.id}) ${kind === 'reg_female' ? 'kız' : 'erkek'} olarak kaydedildi. Yetkili: ${interaction.user.tag}, İsim: \`${nick}\`${cfg.userRoleId ? `, User Rolü: ${roleMention(cfg.userRoleId)}` : ''}`);

          // Mesajı güncelle (butonları devre dışı bırak)
          if (interaction.message) {
            const disabledRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
              new ButtonBuilder().setCustomId(`reg_female:${target.id}`).setLabel('Kız Kayıt').setStyle(ButtonStyle.Success).setDisabled(true),
              new ButtonBuilder().setCustomId(`reg_male:${target.id}`).setLabel('Erkek Kayıt').setStyle(ButtonStyle.Primary).setDisabled(true)
            );
            await interaction.message.edit({ components: [disabledRow] }).catch(() => {});
          }
        } catch (e: any) {
          console.error('Kayıt modal hatası:', e);
          await interaction.reply({ content: `❌ Kayıt sırasında hata oluştu: ${e?.message || 'Bilinmeyen hata'}`, ephemeral: true }).catch(() => {});
        }
      }
    } catch (e) {
      console.error('Kayıt sistemi interaction hatası:', e);
      const anyI: any = interaction;
      if (!anyI.replied && !anyI.deferred) await anyI.reply({ content: 'Bir hata oluştu.', ephemeral: true }).catch(() => {});
    }
  });
}
