/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { config } from 'dotenv';
import { setupReadyEvent } from './events/ready';
import { setupPrefixHandler } from './prefix-handler';
import { setupGuardEvents } from './guard/events';
import { setupLoggingEvents } from './events/logging';
import { setupDiscordLogEvents } from './events/discord-logs';
import { setupVoiceEvents } from './events/voice';
import { setupRoomInteractions } from './rooms/service';
import { setupTicketInteractions } from './features/tickets';
import { setupGiveawayInteractions, setupGiveawayScheduler } from './features/giveaways';
import { setupPollInteractions, setupPollScheduler } from './features/polls';
import { setupSnipeEvents } from './features/snipe';
import { setupWelcomeEvents } from './features/welcome';
import { setupRoleInteractions } from './features/roles-extra';
import { setupPresenceFeatures } from './features/presence';
import { setupHelpUI } from './features/help-ui';
import { setupRegisterSystem } from './features/register';
import { setupAccountGuard } from './features/account-guard';
import { setupServerTemplate } from './features/server-template';
import { setupInviteTracker } from './features/invite-tracker';
import { setupReactionRoles } from './features/reaction-roles';
import { setupStarboard } from './features/starboard';
import { setupReminders } from './features/reminders';
import { setupVerification } from './features/verification';
import { setupMemberSync } from './features/member-sync';
import { ensureGuild } from './utils/helpers';
import { startSettingsBackupWatcher } from './utils/settings-log';
import { startMaintenanceWatcher } from './utils/maintenance';
import { prisma } from '../database/prisma';

config();

const client = new Client({
  // Micup: REST/CDN adresleri discord.com yerine Micup'a yönlendirilir.
  // Gateway adresi discord.js tarafından /gateway/bot üzerinden alınır.
  rest: {
    api: 'https://micup.gg/api',
    cdn: 'https://media.micup.gg',
    mediaProxy: 'https://media.micup.gg'
  },
  shards: 'auto',
  // Micup portalında bu uygulama için Message Content / Sunucu Üyeleri /
  // Presence niyetlerinin açık olması gerekir; aksi halde gateway 4014 verir.
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildWebhooks
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.Reaction,
    Partials.User,
    Partials.GuildMember
  ]
});

async function main() {
  // Sunucu ayarlarını logdan geri yükle, değişiklikleri sürekli kaydet.
  startSettingsBackupWatcher();
  startMaintenanceWatcher(client);
  await prisma.$connect();

  setupReadyEvent(client);
  setupPrefixHandler(client);
  setupGuardEvents(client);
  setupLoggingEvents(client);
  setupDiscordLogEvents(client);
  setupVoiceEvents(client);
  setupRoomInteractions(client);

  // Topluluk sistemleri
  setupTicketInteractions(client);
  setupGiveawayInteractions(client);
  setupGiveawayScheduler(client);
  setupPollInteractions(client);
  setupPollScheduler(client);
  setupSnipeEvents(client);
  setupWelcomeEvents(client);
  setupRoleInteractions(client);
  setupPresenceFeatures(client);
  setupHelpUI(client);
  setupRegisterSystem(client);
  setupAccountGuard(client);
  setupServerTemplate(client);
  setupInviteTracker(client);
  setupReactionRoles(client);
  setupStarboard(client);
  setupReminders(client);
  setupVerification(client);
  setupMemberSync(client);

  client.on('guildCreate', async (guild) => {
    await ensureGuild(guild.id, guild.name);
  });

  client.on('guildUpdate', async (oldGuild, newGuild) => {
    if (oldGuild.name !== newGuild.name) await ensureGuild(newGuild.id, newGuild.name);
  });

  // Micup ses bağlantıları connection_id ile tanınır; discord.js VoiceState
  // bu alanı taşımadığı için botun kendi bağlantı kimliğini burada tutuyoruz.
  (client as any).micupVoiceConnections = new Map<string, string | null>();
  client.on('raw', (packet: any) => {
    if (packet?.t !== 'VOICE_STATE_UPDATE') return;
    const data = packet.d || {};
    if (!data.guild_id || !data.user_id || data.user_id !== client.user?.id) return;
    if (data.channel_id) (client as any).micupVoiceConnections.set(String(data.guild_id), data.connection_id || null);
    else (client as any).micupVoiceConnections.delete(String(data.guild_id));
  });

  process.on('SIGINT', async () => {
    await prisma.$disconnect();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    await prisma.$disconnect();
    process.exit(0);
  });

  await client.login(process.env.MICUP_TOKEN || process.env.DISCORD_TOKEN);
}

main().catch((err) => {
  console.error('Bot crashed:', err);
  process.exit(1);
});
