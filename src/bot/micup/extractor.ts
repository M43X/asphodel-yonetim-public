/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import { ytdlpPath } from './binaries';

const execFileAsync = promisify(execFile);

const AUDIO_FORMAT = 'bestaudio[acodec=opus][abr<=160]/bestaudio[ext=webm][abr<=160]/bestaudio[abr<=160]/bestaudio/best';

export type StreamInfo = {
    id: string;
    title: string;
    url: string;
    durationMs: number;
    thumbnail: string | null;
    streamUrl: string | null;
    streamHeaders: string | null;
    playlist: { title: string; url: string } | null;
};

function isUrl(value: string): boolean {
    return /^https?:\/\//i.test(value) || /^(spotify|soundcloud):/i.test(value);
}

function pickAudioFormat(raw: any): { url: string; headers: string | null } | null {
    const formats = Array.isArray(raw?.formats) ? raw.formats : [];
    const requested = Array.isArray(raw?.requested_formats) ? raw.requested_formats : [];
    const usable = (formats.length ? formats : requested).filter((f: any) =>
        f && f.url && String(f.vcodec || '') === 'none' && String(f.acodec || '') !== 'none'
    );
    if (!usable.length) return null;

    const abr = (f: any) => Number(f.abr) || 0;
    const first = (list: any[]) => (list.length ? list[0] : null);
    const chosen =
        first(usable.filter((f: any) => f.acodec === 'opus' && abr(f) <= 160)) ||
        first(usable.filter((f: any) => f.ext === 'webm' && abr(f) <= 160)) ||
        first(usable.filter((f: any) => abr(f) <= 160)) ||
        usable[0];
    if (!chosen) return null;

    const headers = chosen.http_headers
        ? Object.entries(chosen.http_headers).map(([key, value]) => `${key}: ${value}`).join('\r\n') + '\r\n'
        : null;
    return { url: chosen.url, headers };
}

function normalize(raw: any, playlist: any): StreamInfo | null {
    if (!raw) return null;
    const audio = pickAudioFormat(raw);
    const thumbnails = raw.thumbnails || [];
    const thumbnail = raw.thumbnail
        || (thumbnails.length ? thumbnails[thumbnails.length - 1].url : null)
        || (raw.id ? `https://i.ytimg.com/vi/${raw.id}/hqdefault.jpg` : null);
    const duration = Number(raw.duration) || 0;
    return {
        id: String(raw.id || raw.webpage_url || ''),
        title: raw.title || raw.webpage_url || 'Bilinmeyen parça',
        url: raw.webpage_url || raw.url || '',
        durationMs: duration > 0 ? Math.round(duration * 1000) : 0,
        thumbnail,
        streamUrl: audio?.url || null,
        streamHeaders: audio?.headers || null,
        playlist: playlist || null
    };
}

async function run(args: string[]): Promise<string> {
    const { stdout } = await execFileAsync(ytdlpPath(), args, {
        timeout: 30000,
        maxBuffer: 16 * 1024 * 1024
    });
    return stdout || '';
}

/** Arama/URL/çalma listesini yt-dlp ile çözümler; doğrudan ses URL'sini de alır. */
export async function resolve(query: string): Promise<StreamInfo[]> {
    const target = isUrl(query) ? query : `ytsearch1:${query}`;
    const baseArgs = ['--no-warnings', '--quiet', '--no-part', '--dump-single-json', '--skip-download'];

    let data: any;
    if (isUrl(query)) {
        try {
            const flat = JSON.parse(await run([...baseArgs, '--flat-playlist', query]));
            const entries = Array.isArray(flat.entries) ? flat.entries.filter(Boolean) : [];
            if (entries.length > 1) {
                const playlist = { title: flat.title || flat.id || 'Oynatma Listesi', url: flat.webpage_url || query };
                return entries.slice(0, 50).map(entry => normalize(entry, playlist)).filter((t): t is StreamInfo => !!t);
            }
        } catch {}
    }

    try {
        data = JSON.parse(await run([...baseArgs, target]));
    } catch {
        throw new Error('yt-dlp sonucu okunamadı.');
    }

    const entries = Array.isArray(data.entries) ? data.entries.filter(Boolean) : [data];
    const playlist = entries.length > 1 ? { title: data.title || 'Oynatma Listesi', url: data.webpage_url || query } : null;
    const tracks = entries.map(entry => normalize(entry, playlist)).filter((t): t is StreamInfo => !!t);
    if (!tracks.length) throw new Error('No results');
    return tracks;
}

export { AUDIO_FORMAT };
