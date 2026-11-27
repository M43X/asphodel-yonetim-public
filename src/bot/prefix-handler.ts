/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, Message } from 'discord.js';
import { commands } from './commands/index';
import { logCommand, getGuildSettings } from './utils/helpers';
import { addXp } from './events/logging';
import { handleAfkReturn, handleAfkMentions } from './utils/afk';
import { checkFilters } from './features/filters';
import { checkCustomCommand } from './features/customcommands';
import { checkAutoReply } from './features/autoreply';
import { prisma } from '../database/prisma';

const ROLE_HIERARCHY: Record<string, number> = {
  KURUCU: 4,
  YONETIM: 3,
  YT: 2,
  USER: 1
};

const CMD_SETTING_TTL_MS = 20_000;
const cmdSettingCache = new Map<string, { enabled: boolean | null; expires: number }>();

async function isCommandEnabled(guildId: string, commandName: string): Promise<boolean> {
  const key = `${guildId}:${commandName}`;
  const now = Date.now();
  const hit = cmdSettingCache.get(key);
  if (hit && hit.expires > now) return hit.enabled !== false;

  const row = await prisma.commandSetting.findUnique({
    where: { guildId_commandName: { guildId, commandName } }
  }).catch(() => null);
  const enabled = row ? row.enabled !== false : null; // null => kayıt yok, varsayılan açık
  cmdSettingCache.set(key, { enabled, expires: Date.now() + CMD_SETTING_TTL_MS });
  if (cmdSettingCache.size > 2000) {
    for (const [k, v] of cmdSettingCache) if (v.expires < Date.now()) cmdSettingCache.delete(k);
  }
  return enabled !== false;
}

export async function hasRolePermission(member: any, requiredRole: string): Promise<boolean> {
  if (!member) return false;

  const memberRoles = await prisma.botRole.findMany({
    where: {
      guildId: member.guild.id,
      roleId: { in: member.roles.cache.map((r: any) => r.id) }
    }
  });

  if (memberRoles.length === 0) {
    return requiredRole === 'USER';
  }

  const maxRoleLevel = Math.max(...memberRoles.map(r => ROLE_HIERARCHY[r.category] || 0));
  const requiredLevel = ROLE_HIERARCHY[requiredRole] || 0;

  return maxRoleLevel >= requiredLevel;
}

export function setupPrefixHandler(client: Client) {
  (client as any).commands = commands;

  client.on('messageCreate', async (message: Message) => {
    if (message.author.bot || !message.guild) return;

    const guild = await getGuildSettings(message.guildId!);
    const prefix: string = guild?.prefix || '.';
    const isCommand = message.content.startsWith(prefix);

    // XP güncellemesi yanıt gecikmesine eklenmesin (hata yönetimi addXp içinde)
    void addXp(message);

    // Mesaj filtreleri (küfür / reklam / caps / yasaklı kelime)
    if (await checkFilters(message).catch(() => false)) return;

    const rawArgs = isCommand ? message.content.slice(prefix.length).trim().split(/ +/) : [];
    const commandName = isCommand ? rawArgs.shift()?.toLowerCase() : undefined;

    // AFK: komut yazan kişi geri döndü (afk komutu kendi durumu yönetir)
    if (!commandName || commandName !== 'afk') {
      void handleAfkReturn(message).catch(() => {});
    }
    void handleAfkMentions(message).catch(() => {});

    // Oto cevap kuralları (yalnızca web panelinden yönetilir)
    await checkAutoReply(message, prefix, isCommand).catch(() => {});

    if (!isCommand || !commandName) return;

    const command: any = (commands as Map<string, any>).get(commandName);
    if (!command) {
      // Yerleşik komut değilse özel komutları dene.
      await checkCustomCommand(message, commandName, prefix).catch(() => {});
      return;
    }

    // Panelden devre dışı bırakılan komut kontrolü
    if (!(await isCommandEnabled(message.guildId!, command.name || commandName))) {
      return;
    }

    if (command.roleCategory) {
      const hasPermission = await hasRolePermission(message.member, command.roleCategory);
      if (!hasPermission) {
        await message.reply(`Bu komutu kullanmak için \`${command.roleCategory}\` rolüne ihtiyacın var.`);
        return;
      }
    }

    if (command.permissions && command.permissions.length > 0) {
      const missingPerms: string[] = [];
      for (const perm of command.permissions) {
        if (!message.member?.permissions.has(perm)) {
          missingPerms.push(perm);
        }
      }
      if (missingPerms.length > 0) {
        await message.reply(`Yetersiz izin: ${missingPerms.join(', ')}`);
        return;
      }
    }

    try {
      await command.execute(message, rawArgs);
      await logCommand(message, commandName, rawArgs, true);
    } catch (error: any) {
      console.error(`Komut hatası [${commandName}]:`, error);
      await message.reply('Bir hata oluştu.');
      await logCommand(message, commandName, rawArgs, false, error.message);
    }
  });
}
