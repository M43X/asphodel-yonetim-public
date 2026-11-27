/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { prisma } from '../../database/prisma';

function parseIdList(json: string | null | undefined): string[] {
  try {
    const value = JSON.parse(json || '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export async function getGuardConfig(guildId: string) {
  let config = await prisma.guardConfig.findUnique({
    where: { guildId }
  });

  if (!config) {
    config = await prisma.guardConfig.create({
      data: { guildId }
    });
  }

  return {
    urlGuardEnabled: config.urlGuardEnabled,
    channelGuardEnabled: config.channelGuardEnabled,
    roleGuardEnabled: config.roleGuardEnabled,
    botGuardEnabled: config.botGuardEnabled,
    webhookGuardEnabled: config.webhookGuardEnabled,
    emojiGuardEnabled: config.emojiGuardEnabled,
    antiSpamEnabled: config.antiSpamEnabled,
    antiRaidEnabled: config.antiRaidEnabled,
    antiSpamThreshold: config.antiSpamThreshold,
    antiSpamWindow: config.antiSpamWindow,
    antiRaidThreshold: config.antiRaidThreshold,
    antiRaidWindow: config.antiRaidWindow,
    raidMinAccountAge: config.raidMinAccountAge,
    punishment: config.punishment,
    whitelist: parseIdList(config.whitelist),
    botMessageWhitelist: parseIdList((config as any).botMessageWhitelist)
  };
}

export async function isWhitelisted(guildId: string, userId: string): Promise<boolean> {
  const config = await getGuardConfig(guildId);
  return config.whitelist.includes(userId);
}
