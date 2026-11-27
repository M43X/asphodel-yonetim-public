/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { Client } from 'discord.js';
import { isMaintenance } from './maintenance';

// Yönetim botuna özel durum mesajları (müzik botundaki döndürme sistemiyle aynı mantık).
const activities = [
  '.help • ASPHODEL Yönetim',
  '.guard • Sunucu koruması aktif',
  '.panel • Yönetim paneli',
  '.kayit • Kayıt sistemi',
  '.ticket • Destek sistemi',
  '.istatistik • Sunucu istatistikleri'
];

/** 30 saniyede bir rastgele durum mesajı gösterir; bakım modunda durum korunur. */
export function startStatusRotation(client: Client): void {
  const setPresence = () => {
    if (!client.user || isMaintenance()) return;
    try {
      const text = activities[Math.floor(Math.random() * activities.length)];
      client.user.setPresence({ activities: [{ name: text, type: 2 }], status: 'online' } as any);
      console.log(`[DURUM] ${text}`);
    } catch {}
  };

  setPresence();
  setInterval(setPresence, 30_000).unref();
}
