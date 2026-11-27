/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

// dist/bot/utils -> proje kökü
const root = path.resolve(__dirname, '..', '..', '..');
const script = path.join(root, 'scripts', 'settings-backup.php');

function phpBinary(): string {
  const candidates = [
    process.env.PHP_BIN,
    'php',
    'C:\\Program Files\\PHP\\php.exe',
    '/usr/bin/php'
  ].filter((value): value is string => Boolean(value));

  for (const candidate of candidates) {
    try {
      if (candidate === 'php') {
        execFileSync(candidate, ['-v'], { stdio: 'ignore', timeout: 5000 });
        return candidate;
      }
      if (fs.existsSync(candidate)) return candidate;
    } catch {}
  }
  return 'php';
}

/** Ayar yedeği scriptini çalıştırır; hata botu durdurmaz. */
export function runSettingsBackup(mode: 'check' | 'restore' | 'force' | 'init' = 'check'): string {
  try {
    const output = execFileSync(phpBinary(), [script, mode], {
      cwd: root,
      encoding: 'utf8',
      timeout: 20000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const text = String(output).trim();
    if (text) console.log(`[AYAR LOG] ${mode}: ${text}`);
    return text;
  } catch (error: any) {
    const detail = String(error?.stderr || error?.message || error).slice(0, 300);
    console.error(`[AYAR LOG] ${mode} hatası: ${detail}`);
    return '';
  }
}

/**
 * Bot açılırken eksik ayarları logdan geri yükler,
 * ardından tüm ayar değişikliklerini düzenli olarak loglar.
 */
export function startSettingsBackupWatcher(): void {
  runSettingsBackup('restore');
  const timer = setInterval(() => runSettingsBackup('check'), 30_000);
  timer.unref();
}
