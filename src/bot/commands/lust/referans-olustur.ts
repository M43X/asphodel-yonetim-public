/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Message } from 'discord.js';
import { prisma } from '../../../database/prisma';
import { generateReferralCode, logCommand } from '../../utils/helpers';

export const referansOlustur = {
  name: 'referans-olustur',
  description: 'Kendinize özel referans kodu oluşturur',
  usage: '.referans-olustur',
  category: 'management',
  roleCategory: 'YT',
  permissions: [],
  execute: async (message: Message) => {
    try {
      const member = await prisma.member.findFirst({
        where: {
          guildId: message.guildId!,
          userId: message.author.id
        }
      });

      if (!member) {
        return message.reply('Önce kayıt olmanız gerekiyor.');
      }

      if (member.referralCode) {
        return message.reply(`Zaten referans kodunuz var: \`${member.referralCode}\``);
      }

      // Ortak üreticiyi kullan; çakışma ihtimaline karşı birkaç kez dene.
      let newCode = '';
      for (let i = 0; i < 5 && !newCode; i++) {
        const candidate = generateReferralCode();
        const taken = await prisma.member.findUnique({ where: { referralCode: candidate } }).catch(() => null);
        if (!taken) newCode = candidate;
      }
      if (!newCode) throw new Error('Benzersiz referans kodu üretilemedi');

      await prisma.member.update({
        where: { id: member.id },
        data: { referralCode: newCode }
      });

      await logCommand(message, 'referans-olustur', [newCode], true);
      await message.reply(`Referans kodunuz oluşturuldu: \`${newCode}\`\nBu kodu paylaşarak arkadaşlarınızı davet edebilirsiniz!`);
    } catch (error: any) {
      await message.reply('Referans kodu oluşturulurken hata oluştu.');
      await logCommand(message, 'referans-olustur', [], false, error.message);
    }
  }
};
