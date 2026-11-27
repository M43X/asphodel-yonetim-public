/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { GuildMember, VoiceChannel, TextBasedChannel } from 'discord.js';
import { resolve } from '../micup/extractor';
import { VoiceSession } from '../micup/voice-session';

export type Track = {
    title: string;
    url: string;
    requestedBy: string;
    durationInSec?: number;
    thumbnail?: string;
    streamUrl?: string;
    streamHeaders?: string;
};

export type LoopMode = 'off' | 'track' | 'queue';

type Queue = {
    tracks: Track[];
    current?: Track;
    voice: VoiceSession;
    textChannel?: TextBasedChannel;
    volume: number;
    loop: LoopMode;
    idleTimer?: NodeJS.Timeout;
    generation: number;
    playing: boolean;
};

const queues = new Map<string, Queue>();

function clearIdleTimer(queue: Queue) {
    if (queue.idleTimer) {
        clearTimeout(queue.idleTimer);
        queue.idleTimer = undefined;
    }
}

function scheduleIdleDisconnect(guildId: string, reason: string) {
    const queue = queues.get(guildId);
    if (!queue) return;
    clearIdleTimer(queue);
    queue.idleTimer = setTimeout(() => {
        const q = queues.get(guildId);
        if (!q) return;
        (q.textChannel as any)?.send(`👋 ${reason} Müzik oturumu sonlandırıldı.`).catch(() => {});
        q.voice.disconnect().catch(() => {});
        queues.delete(guildId);
    }, 120_000);
}

function getQueue(guildId: string, client: any, guild: any): Queue {
    let queue = queues.get(guildId);
    if (!queue) {
        queue = {
            tracks: [],
            voice: new VoiceSession(client, guild, { volume: 80 }),
            volume: 80,
            loop: 'off',
            generation: 0,
            playing: false
        };
        queue.voice.setVolume(80);
        queues.set(guildId, queue);
    }
    return queue;
}

function durationLabel(track?: Track): string {
    const sec = track?.durationInSec || 0;
    if (sec <= 0) return '';
    return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}${sec >= 3600 ? '+' : ''}`;
}

async function startCurrent(guildId: string, track: Track, seek = 0) {
    const queue = queues.get(guildId);
    if (!queue || !queue.voice.connected) return;
    const generation = ++queue.generation;
    queue.current = track;
    queue.playing = true;
    clearIdleTimer(queue);

    const started = queue.voice.play(track, {
        seek,
        onStart: () => {
            if (generation !== queue.generation) return;
            const dur = durationLabel(track);
            (queue.textChannel as any)?.send(
                `🎵 **Şimdi çalıyor:** ${track.title}${dur ? ` \`${dur}\`` : ''}\nİsteyen: <@${track.requestedBy}>`
            ).catch(() => {});
        }
    });

    started.then(reason => {
        if (generation !== queue.generation) return;
        onTrackEnd(guildId, queue, track, reason).catch(error => console.error('[MUSIC END]', error));
    }).catch(error => {
        if (generation !== queue.generation) return;
        console.error('[MUSIC PLAY]', error);
        onTrackEnd(guildId, queue, track, 'error').catch(e => console.error('[MUSIC END]', e));
    });
}

async function onTrackEnd(guildId: string, queue: Queue, finished: Track, reason: string) {
    queue.playing = false;
    if (reason === 'error') {
        (queue.textChannel as any)?.send('⚠️ Parça oynatılırken hata oluştu.').catch(() => {});
    }

    if (queue.loop === 'track' && reason === 'finished') {
        return startCurrent(guildId, finished);
    }
    if (queue.loop === 'queue') queue.tracks.push(finished);

    const next = queue.tracks.shift();
    if (next) return startCurrent(guildId, next);

    queue.current = undefined;
    (queue.textChannel as any)?.send('🎵 Kuyruk bitti.').catch(() => {});
    scheduleIdleDisconnect(guildId, 'Kuyruk bitti ve 2 dakika boyunca yeni parça eklenmedi.');
}

export async function play(member: GuildMember, channel: VoiceChannel, query: string, textChannel: TextBasedChannel) {
    const guildId = member.guild.id;
    const queue = getQueue(guildId, member.client, member.guild);
    queue.textChannel = textChannel;
    clearIdleTimer(queue);

    let infos;
    try {
        infos = await resolve(query);
    } catch (error) {
        console.error('[MUSIC RESOLVE]', error);
        await (textChannel as any)?.send('❌ Parça aranamadı. Farklı bir arama veya bağlantı dene.').catch(() => {});
        return;
    }
    if (!infos.length) {
        await (textChannel as any)?.send('❌ Bu sorguyla eşleşen parça bulunamadı.').catch(() => {});
        return;
    }

    const tracks: Track[] = infos.map(info => ({
        title: info.title,
        url: info.url,
        requestedBy: member.id,
        durationInSec: info.durationMs ? Math.round(info.durationMs / 1000) : undefined,
        thumbnail: info.thumbnail || undefined,
        streamUrl: info.streamUrl || undefined,
        streamHeaders: info.streamHeaders || undefined
    }));

    if (!queue.voice.connected) {
        try {
            await queue.voice.connect(channel);
        } catch (error) {
            console.error('[MUSIC CONNECT]', error);
            await (textChannel as any)?.send('❌ Ses kanalına bağlanılamadı (LiveKit izni gelmedi).').catch(() => {});
            queues.delete(guildId);
            return;
        }
    }

    if (queue.current) {
        queue.tracks.push(...tracks);
        if (tracks.length === 1) {
            await (textChannel as any)?.send(`➕ Kuyruğa eklendi: **${tracks[0].title}** (${queue.tracks.length}. sırada)`).catch(() => {});
        } else {
            await (textChannel as any)?.send(`➕ **${tracks.length}** parça kuyruğa eklendi (çalma listesi).`).catch(() => {});
        }
        return;
    }

    const [first, ...rest] = tracks;
    queue.tracks.push(...rest);
    await startCurrent(guildId, first);
    if (rest.length) {
        await (textChannel as any)?.send(`➕ Ayrıca **${rest.length}** parça kuyruğa eklendi.`).catch(() => {});
    }
}

export function skip(guildId: string): boolean {
    const queue = queues.get(guildId);
    if (!queue?.current) return false;
    if (queue.loop === 'track') queue.loop = 'off';
    queue.voice.stop('skip');
    return true;
}

export function stop(guildId: string): boolean {
    const queue = queues.get(guildId);
    if (!queue) return false;
    clearIdleTimer(queue);
    queue.tracks = [];
    queue.loop = 'off';
    queue.generation++;
    queue.playing = false;
    queue.current = undefined;
    queue.voice.disconnect().catch(() => {});
    queues.delete(guildId);
    return true;
}

export function pause(guildId: string): boolean {
    const queue = queues.get(guildId);
    if (!queue?.current || queue.voice.paused) return false;
    queue.voice.setPaused(true);
    return true;
}

export function resume(guildId: string): boolean {
    const queue = queues.get(guildId);
    if (!queue?.current || !queue.voice.paused) return false;
    queue.voice.setPaused(false);
    return true;
}

export function setVolumeLevel(guildId: string, value: number): number | null {
    const queue = queues.get(guildId);
    if (!queue) return null;
    queue.volume = Math.min(150, Math.max(0, Math.round(value)));
    queue.voice.setVolume(queue.volume);
    return queue.volume;
}

export function getQueueInfo(guildId: string) {
    const queue = queues.get(guildId);
    if (!queue) return { current: undefined, tracks: [], volume: 80, paused: false, loop: 'off' as LoopMode };
    return {
        current: queue.current,
        tracks: [...queue.tracks],
        volume: queue.volume,
        paused: queue.voice.paused,
        loop: queue.loop
    };
}

export function setLoopMode(guildId: string, mode: LoopMode): LoopMode | null {
    const queue = queues.get(guildId);
    if (!queue) return null;
    queue.loop = mode;
    return queue.loop;
}

export function shuffleQueue(guildId: string): boolean {
    const queue = queues.get(guildId);
    if (!queue || queue.tracks.length < 2) return false;
    for (let i = queue.tracks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue.tracks[i], queue.tracks[j]] = [queue.tracks[j], queue.tracks[i]];
    }
    return true;
}

export function removeTrack(guildId: string, index1Based: number): Track | null {
    const queue = queues.get(guildId);
    if (!queue) return null;
    const idx = index1Based - 1;
    if (idx < 0 || idx >= queue.tracks.length) return null;
    const [removed] = queue.tracks.splice(idx, 1);
    return removed || null;
}

export function clearQueueTracks(guildId: string): number {
    const queue = queues.get(guildId);
    if (!queue) return 0;
    const count = queue.tracks.length;
    queue.tracks = [];
    return count;
}

export function getNowPlaying(guildId: string) {
    const queue = queues.get(guildId);
    if (!queue?.current) return null;
    return {
        track: queue.current,
        paused: queue.voice.paused,
        volume: queue.volume,
        loop: queue.loop,
        queueLength: queue.tracks.length
    };
}

/** Bot seste yalnız kaldıysa otomatik ayrılmayı zamanla (voiceStateUpdate'ten çağrılabilir). */
export function handleVoiceStateIdle(guildId: string, humanCount: number) {
    const queue = queues.get(guildId);
    if (!queue) return;
    if (humanCount <= 0) {
        scheduleIdleDisconnect(guildId, 'Ses kanalında dinleyici kalmadı.');
    } else if (queue.current || queue.tracks.length > 0) {
        clearIdleTimer(queue);
    }
}

/** Geriye dönük uyumluluk: eski import adı. */
export { setVolumeLevel as setVolume };
