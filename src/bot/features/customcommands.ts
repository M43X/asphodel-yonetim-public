/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';

export const customCommand = {
  name: 'custom-command',
  description: 'Özel komutları yönetir',
  usage: '.custom-command <ekle|sil|liste> [ad] [yanıt]',
  category: 'custom',
  roleCategory: 'YONETIM',
  permissions: [],
  execute: async (message: Message, args: string[]) => {
    const guildId = message.guildId!;
    const sub = (args[0] || 'liste').toLocaleLowerCase('tr');

    if (sub === 'ekle' || sub === 'add') {
      const name = (args[1] || '').toLocaleLowerCase('tr').replace(/^[.!]/, '');
      const response = args.slice(2).join(' ');
      if (!name || !response) return message.reply('Kullanım: `.custom-command ekle <ad> <yanıt>`');
      await prisma.customCommand.upsert({
        where: { guildId_name: { guildId, name } },
        update: { response: response.slice(0, 1900), createdBy: message.author.tag },
        create: { guildId, name, response: response.slice(0, 1900), createdBy: message.author.tag, createdAt: new Date().toISOString() }
      });
      return message.reply(`✅ Özel komut \`${name}\` kaydedildi.`);
    }

    if (sub === 'sil' || sub === 'delete') {
      const name = (args[1] || '').toLocaleLowerCase('tr').replace(/^[.!]/, '');
      const result = await prisma.customCommand.deleteMany({ where: { guildId, name } });
      return message.reply(result.count ? `✅ \`${name}\` silindi.` : 'Böyle bir özel komut yok.');
    }

    const rows = await prisma.customCommand.findMany({ where: { guildId }, orderBy: { name: 'asc' } });
    const embed = new EmbedBuilder()
      .setTitle('📝 Özel Komutlar')
      .setDescription(rows.length ? rows.map(r => `\`${r.name}\` — kullanım: ${r.uses}`).join('\n') : 'Henüz özel komut yok.')
      .setColor(0x8E44AD)
      .setFooter({ text: 'Eklemek için: .custom-command ekle <ad> <yanıt>' });
    await message.reply({ embeds: [embed] });
  }
};

/** Prefix handler tarafından, yerleşik komut bulunamadığında çağrılır. */
export async function checkCustomCommand(message: Message, commandName: string, prefix: string): Promise<boolean> {
  if (!message.guild) return false;
  const cmd = await prisma.customCommand.findUnique({
    where: { guildId_name: { guildId: message.guildId!, name: commandName } }
  });
  if (!cmd) return false;

  const response = cmd.response
    .replace(/\{user\}/g, `<@${message.author.id}>`)
    .replace(/\{username\}/g, message.author.username)
    .replace(/\{guild\}/g, message.guild.name)
    .replace(/\{prefix\}/g, prefix);

  await (message.channel as any).send(response).catch(() => {});
  void prisma.customCommand.update({ where: { id: cmd.id }, data: { uses: { increment: 1 } } }).catch(() => {});
  return true;
}
