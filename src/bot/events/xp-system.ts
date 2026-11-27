/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message, EmbedBuilder } from 'discord.js';
import { prisma } from '../../database/prisma';
import { logEmbed, sendLog } from '../utils/log-router';

async function getLevelConfig(guildId: string) {
  const existing = await (prisma as any).levelConfig.findUnique({ where: { guildId } }).catch(() => null);
  return existing || { enabled: true, logChannelId: null, announce: true };
}

export async function addXp(message: Message) {
  if (!message.guild || message.author.bot) return;

  try {
    const cfg = await getLevelConfig(message.guildId!);
    if (cfg && cfg.enabled === false) return;

    const xpGain = Math.floor(Math.random() * 5) + 1;
    const userLevel = await prisma.userLevel.upsert({
      where: {
        guildId_userId: {
          guildId: message.guildId!,
          userId: message.author.id
        }
      },
      update: {
        xp: { increment: xpGain },
        messages: { increment: 1 },
        lastXpAt: new Date().toISOString()
      },
      create: {
        guildId: message.guildId!,
        userId: message.author.id,
        userName: message.author.tag,
        xp: xpGain,
        messages: 1,
        lastXpAt: new Date().toISOString()
      }
    });

    const newLevel = Math.floor(userLevel.xp / 100) + 1;
    if (newLevel > userLevel.level) {
      await prisma.userLevel.update({
        where: { id: userLevel.id },
        data: { level: newLevel, userName: message.author.tag }
      });

      // Seviye ödülü: "Seviye X" adlı rol varsa otomatik verilir.
      let rewardText = '';
      const rewardRole = message.guild.roles.cache.find(r => r.name.toLowerCase() === `seviye ${newLevel}`);
      if (rewardRole && message.member) {
        await message.member.roles.add(rewardRole).catch(() => {});
        rewardText = `\n🎁 Ödül: ${rewardRole.name}`;
      }

      const embed = new EmbedBuilder()
        .setTitle('🎉 Seviye Atladın!')
        .setDescription(`${message.author}, **${newLevel}. seviyeye** ulaştın!${rewardText}`)
        .setColor(0x2ECC71)
        .setThumbnail(message.author.displayAvatarURL({ size: 128 }));

      if (cfg.announce !== false) {
        const targetChannelId = cfg.logChannelId || message.channelId;
        const targetChannel = message.guild.channels.cache.get(targetChannelId) || message.channel;
        if (targetChannel && (targetChannel as any).isTextBased?.()) {
          await (targetChannel as any).send({ embeds: [embed] }).catch(() => {});
        }
      }
      await sendLog(message.guild, message.guildId!, 'level', logEmbed({
        title: 'Seviye Atladı',
        description: `${message.author.tag} **${newLevel}. seviyeye** ulaştı.`,
        fields: [
          { name: 'Üye', value: `${message.author} (\`${message.author.id}\`)`, inline: true },
          { name: 'Seviye', value: String(newLevel), inline: true },
          { name: 'Kanal', value: `<#${message.channelId}>`, inline: true }
        ],
        avatar: message.author.displayAvatarURL({ size: 128 })
      }, 'level'));
    }
  } catch (error: any) {
    console.error('XP ekleme hatası:', error);
  }
}
