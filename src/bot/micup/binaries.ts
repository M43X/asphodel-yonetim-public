/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import fs from 'fs';
import path from 'path';

function firstExisting(candidates: Array<string | null | undefined>, fallback: string): string {
    for (const candidate of candidates) {
        if (!candidate) continue;
        try {
            if (fs.existsSync(candidate)) return candidate;
        } catch {}
    }
    return fallback;
}

export function ffmpegPath(): string {
    let fromPackage: string | null = null;
    try { fromPackage = require('ffmpeg-static'); } catch {}
    return firstExisting([
        path.resolve(process.cwd(), 'bin', 'ffmpeg'),
        fromPackage,
        '/usr/bin/ffmpeg'
    ], 'ffmpeg');
}

export function ytdlpPath(): string {
    return firstExisting([
        path.resolve(process.cwd(), 'bin', 'yt-dlp'),
        '/usr/bin/yt-dlp'
    ], 'yt-dlp');
}
