/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client } from 'discord.js';
import { setupMessageLogging } from './message-log';
import { setupMemberLogging } from './member-log';
import { setupRoleLogging } from './role-log';
import { setupChannelLogging } from './channel-log';
import { setupGuildLogging } from './guild-log';
import { addXp } from './xp-system';

export function setupLoggingEvents(client: Client) {
  setupMessageLogging(client);
  setupMemberLogging(client);
  setupRoleLogging(client);
  setupChannelLogging(client);
  setupGuildLogging(client);
}

export { addXp };
