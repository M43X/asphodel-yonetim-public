/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message, EmbedBuilder } from 'discord.js';
import { logCommand } from '../../utils/helpers';

export const hack = {
  name: 'hack',
  description: 'Hack simülasyonu yapar',
  usage: '.hack @kullanıcı',
  category: 'fun',
  roleCategory: 'USER',
  permissions: [],
  execute: async (message: Message) => {
    const target = message.mentions.members?.first() || message.member!;
    const user = target.user;

    const steps = [
      'IP adresi alınıyor...',
      'Portlar taranıyor...',
      'Güvenlik açıkları aranıyor...',
      'Şifre kırılıyor...',
      'Veriler çalınıyor...',
      'Sistem ele geçiriliyor...',
      'İzler siliniyor...'
    ];

    const embed = new EmbedBuilder()
      .setTitle('💻 Hack Simülasyonu Başlatılıyor...')
      .setDescription(`Hedef: ${user.tag}`)
      .setColor(0x5865F2)
      .setTimestamp();

    const msg = await message.reply({ embeds: [embed] });

    for (let i = 0; i < steps.length; i++) {
      await new Promise(r => setTimeout(r, 800));
      embed.setDescription(`Hedef: ${user.tag}\n\n⏳ ${steps[i]}`);
      await msg.edit({ embeds: [embed] });
    }

    embed.setDescription(`Hedef: ${user.tag}\n\n✅ Hack tamamlandı!`);
    embed.setColor(0x57F287);
    await msg.edit({ embeds: [embed] });

    await logCommand(message, 'hack', [user.tag], true);
  }
};
