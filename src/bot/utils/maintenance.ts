/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client } from 'discord.js';
import fs from 'fs';
import path from 'path';

// Miccup Botlar\Yonetim Botu\asphodel-micup\dist\bot\utils -> Miccup Botlar\deploy
const deployDir = path.resolve(__dirname, '..', '..', '..', '..', '..', 'deploy');
const ownFlagPath = path.join(deployDir, 'maintenance-yonetim.flag');

// Sadece bu bota ait bayrak geçerlidir; global bayrak kullanılmaz.
export function isMaintenance(): boolean {
  try { return fs.existsSync(ownFlagPath); } catch { return false; }
}

/**
 * deploy/maintenance-yonetim.flag dosyası varken bu bot çevrimiçi kalır,
 * activity'si "Bakım modunda ⚙️" olur ve komutlar yanıt vermez.
 * Diğer botlar kendi bayraklarıyla bağımsız olarak kontrol edilir.
 */
export function startMaintenanceWatcher(client: Client): void {
  let current: boolean | null = null;
  let interceptInstalled = false;

  const installInterceptor = () => {
    if (interceptInstalled) return;
    interceptInstalled = true;
    const original = client.emit.bind(client);
    (client as any).emit = (event: string, ...args: any[]) => {
      if (isMaintenance() && (event === 'interactionCreate' || event === 'messageCreate')) {
        const value = args[0];
        try {
          if (event === 'interactionCreate' && value?.isRepliable && !value.replied && !value.deferred) {
            value.reply({ content: '⚙️ Bot bakım modunda, lütfen birazdan tekrar deneyin.', ephemeral: true }).catch(() => {});
          }
        } catch {}
        return false;
      }
      return (original as any)(event, ...args);
    };
  };

  const apply = async () => {
    if (!client.user) return; // giriş tamamlanmadı, sonraki turda tekrar dene
    const active = isMaintenance();
    if (active === current) return;
    current = active;
    installInterceptor();
    try {
      if (active) {
        await client.user.setActivity('Bakım modunda ⚙️', { type: 4 as any });
        console.log('[BAKIM] Mod acildi: Bakım modunda ⚙️');
      } else {
        await client.user.setActivity(null);
        console.log('[BAKIM] Mod kapandi, komutlar aktif');
      }
    } catch (error: any) {
      console.error('[BAKIM] durum ayarlanamadi: ' + String(error?.message || error).slice(0, 200));
    }
  };

  void apply();
  setInterval(() => { void apply(); }, 2000).unref();
}
