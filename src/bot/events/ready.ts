/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client } from 'discord.js';
import { ensureGuild } from '../utils/helpers';
import { closeStaleVoiceLogs } from './voice';
import { startStatusRotation } from '../utils/status';

/** Gerçek clientReady olayı: giriş sonrası sunucuları DB'ye kaydeder. */
export function setupReadyEvent(client: Client) {
  const onReady = async () => {
    console.log(`✅ Bot giriş yaptı: ${client.user?.tag}`);

    for (const [id, guild] of client.guilds.cache) {
      try {
        await ensureGuild(id, guild.name);
      } catch (e) {
        console.error(`Guild kaydı hatası [${id}]:`, e);
      }
    }

    await closeStaleVoiceLogs();
    startStatusRotation(client);
    console.log(`📡 ${client.guilds.cache.size} sunucuda aktif.`);
  };

  client.once('clientReady', onReady as any);
}
