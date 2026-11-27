/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, Interaction, TextChannel } from 'discord.js';

export const rolAl = {
  name: 'rol-al',
  description: 'Bir rolden çıkar',
  usage: '.rol-al <@rol|rol adı>',
  category: 'roles',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const role = message.mentions.roles.first() ||
      message.guild?.roles.cache.find(r => r.name.toLocaleLowerCase('tr') === args.join(' ').toLocaleLowerCase('tr'));
    if (!role) return message.reply('Bir rol belirtmelisin.');
    if (!message.member?.roles.cache.has(role.id)) return message.reply('Bu rol sende yok.');
    await message.member.roles.remove(role).catch(() => message.reply('Rol alınamadı (yetki sırası olabilir).'));
    await message.reply(`✅ **${role.name}** rolünden çıktın.`);
  }
};

export const rolVer = {
  name: 'rol-ver',
  description: 'Bir kullanıcıya rol ver',
  usage: '.rol-ver @kullanıcı <@rol>',
  category: 'roles',
  roleCategory: 'YONETIM',
  permissions: ['ManageRoles'],
  execute: async (message: Message, args: string[]) => {
    const target = message.mentions.members?.first();
    const role = message.mentions.roles.first();
    if (!target || !role) return message.reply('Kullanım: `.rol-ver @kullanıcı <@rol>`');
    await target.roles.add(role).catch(() => message.reply('Rol verilemedi (yetki sırası olabilir).'));
    await message.reply(`✅ ${target.user.tag} kullanıcısına **${role.name}** rolü verildi.`);
  }
};

export const rolOlustur = {
  name: 'rol-oluştur',
  description: 'Yeni rol oluşturur',
  usage: '.rol-oluştur <renk hex> <ad>',
  category: 'roles',
  roleCategory: 'YONETIM',
  permissions: ['ManageRoles'],
  execute: async (message: Message, args: string[]) => {
    const color = args[0];
    const name = args.slice(1).join(' ');
    if (!/^#[0-9a-fA-F]{6}$/.test(color) || !name) {
      return message.reply('Kullanım: `.rol-oluştur #ff0000 Rol Adı`');
    }
    const role = await message.guild?.roles.create({ name: name.slice(0, 32), color: color as any });
    await message.reply(`✅ **${role?.name}** rolü oluşturuldu.`);
  }
};

export const butonRol = {
  name: 'buton-rol',
  description: 'Rol alma butonları oluşturur',
  usage: '.buton-rol <#kanal> <@rol1> [@rol2 ...]',
  category: 'roles',
  roleCategory: 'YONETIM',
  permissions: ['ManageRoles'],
  execute: async (message: Message, args: string[]) => {
    const channel = message.mentions.channels.first() as TextChannel | undefined;
    const roles = [...message.mentions.roles.values()];
    if (!channel?.isTextBased() || roles.length === 0) {
      return message.reply('Kullanım: `.buton-rol <#kanal> <@rol1> [@rol2 ...]`');
    }

    const embed = new EmbedBuilder()
      .setTitle('🎭 Rol Al / Bırak')
      .setDescription('Aşağıdaki butonlara basarak rollerini alabilir veya bırakabilirsin.\n\nYeşil buton = rol sende, gri buton = rol sende yok.')
      .setColor(0x9B59B6);

    const rows: ActionRowBuilder<ButtonBuilder>[] = [];
    for (let i = 0; i < roles.length; i += 5) {
      const row = new ActionRowBuilder<ButtonBuilder>();
      roles.slice(i, i + 5).forEach(role => {
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`role_toggle:${role.id}`)
            .setLabel(role.name.slice(0, 80))
            .setStyle(message.guild?.roles.cache.get(role.id) ? ButtonStyle.Primary : ButtonStyle.Secondary)
        );
      });
      rows.push(row);
    }

    await channel.send({ embeds: [embed], components: rows });
    await message.reply(`✅ ${roles.length} rol butonu <#${channel.id}> kanalına eklendi.`);
  }
};

export function setupRoleInteractions(client: Client) {
  client.on('interactionCreate', async (interaction: Interaction) => {
    if (!interaction.isButton() || !interaction.customId.startsWith('role_toggle:')) return;
    try {
      const roleId = interaction.customId.split(':')[1];
      const role = interaction.guild?.roles.cache.get(roleId);
      if (!role) {
        await interaction.reply({ content: 'Rol bulunamadı.', ephemeral: true });
        return;
      }
      const me = interaction.guild?.members.me;
      if (!me || me.roles.highest.position <= role.position) {
        await interaction.reply({ content: 'Bu rolü yönetmek için botun rolü yetersiz.', ephemeral: true });
        return;
      }

      const member = await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
      if (!member) return;
      const has = member.roles.cache.has(roleId);
      if (has) await member.roles.remove(role).catch(() => {});
      else await member.roles.add(role).catch(() => {});

      await interaction.reply({ content: has ? `✅ **${role.name}** rolünden çıktın.` : `✅ **${role.name}** rolünü aldın.`, ephemeral: true });
    } catch (e) {
      console.error('Rol butonu hatası:', e);
      const anyInt: any = interaction;
      if (!anyInt.replied) await anyInt.reply({ content: 'Bir hata oluştu.', ephemeral: true }).catch(() => {});
    }
  });
}
