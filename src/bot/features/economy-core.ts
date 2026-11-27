/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { prisma } from '../../database/prisma';

/** Sunucu ekonomi ayarları (yoksa varsayılanları oluşturur). */
export async function getEconomyConfig(guildId: string) {
  let config = await prisma.economyConfig.findUnique({ where: { guildId } });
  if (!config) config = await prisma.economyConfig.create({ data: { guildId } });
  return config;
}

/** Kullanıcı cüzdanı (yoksa oluşturur). */
export async function getWallet(guildId: string, userId: string, userName: string) {
  return prisma.economy.upsert({
    where: { guildId_userId: { guildId, userId } },
    update: { userName },
    create: { guildId, userId, userName }
  });
}

/** Bakiye değişimi + kalıcı ekonomi logu (tek işlemde tutarlı). */
export async function applyBalance(
  guildId: string,
  userId: string,
  userName: string,
  amount: number,
  type: string,
  detail?: string
) {
  const wallet = await getWallet(guildId, userId, userName);
  const updated = await prisma.economy.update({
    where: { id: wallet.id },
    data: amount >= 0
      ? { balance: { increment: amount }, totalEarned: { increment: amount } }
      : { balance: { decrement: Math.abs(amount) }, totalSpent: { increment: Math.abs(amount) } }
  });

  await prisma.economyLog.create({
    data: {
      guildId, userId, userName, type, amount,
      balanceAfter: updated.balance,
      detail: detail || null,
      createdAt: new Date().toISOString()
    }
  });

  return updated;
}

/** Bahis miktarını doğrular; hata mesajı döner veya sayı. */
export function parseBet(raw: string | undefined, balance: number, max: number): { value?: number; error?: string } {
  if (!raw) return { error: 'Bir bahis miktarı belirtmelisin.' };
  const lower = raw.toLocaleLowerCase('tr');
  if (lower === 'all' || lower === 'hepsi') {
    if (balance <= 0) return { error: 'Bakiyen yetersiz.' };
    return { value: Math.min(balance, max) };
  }
  const value = parseInt(raw, 10);
  if (isNaN(value) || value <= 0) return { error: 'Geçerli bir miktar belirtmelisin.' };
  if (value > balance) return { error: `Yetersiz bakiye. Bakiyen: **${balance}**.` };
  if (value > max) return { error: `Bu oyun için maksimum bahis **${max}**.` };
  return { value };
}

export function formatCoin(amount: number, name = 'coin'): string {
  return `${amount.toLocaleString('tr-TR')} ${name}`;
}
