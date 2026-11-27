/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

import { spawn } from 'child_process';
import { ffmpegPath, ytdlpPath } from './binaries';
import { AUDIO_FORMAT } from './extractor';

const livekit: any = require('@livekit/rtc-node');

const SAMPLE_RATE = 48000;
const CHANNELS = 1;
const FRAME_SAMPLES = 4800; // 100 ms
const FRAME_BYTES = FRAME_SAMPLES * 2;

function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/** Kuyruk nesnesi olmadan gateway op 4 göndermek için. */
export function sendVoicePlacement(client: any, guild: any, channelId: string | null, options: any = {}) {
    const payload: any = {
        guild_id: String(guild.id),
        channel_id: channelId ? String(channelId) : null,
        self_mute: false,
        self_deaf: options.selfDeaf !== false
    };
    if (options.connectionId) payload.connection_id = options.connectionId;
    const shard = guild.shard || client.ws?.shards?.get(guild.shardId);
    if (!shard) throw new Error('Bu sunucu için gateway shard bulunamadı.');
    shard.send({ op: 4, d: payload });
    return payload;
}

export class VoiceSession {
    client: any;
    guild: any;
    channel: any = null;
    room: any = null;
    source: any = null;
    track: any = null;
    connectionId: string | null = null;
    volume: number;
    paused = false;
    pausedAt: number | null = null;
    pauseWaiters: Array<() => void> = [];
    playedSamples = 0;
    startOffsetMs = 0;
    processes: any[] = [];
    playToken: any = Symbol('idle');
    ended: Promise<string> = Promise.resolve('idle');
    stopReason = 'stop';

    constructor(client: any, guild: any, options: any = {}) {
        this.client = client;
        this.guild = guild;
        this.volume = options.volume ?? 80;
    }

    get connected(): boolean {
        return !!this.room;
    }

    get positionMs(): number {
        return this.startOffsetMs + Math.round((this.playedSamples * 1000) / SAMPLE_RATE);
    }

    async connect(channel: any): Promise<void> {
        if (this.connected && this.channel?.id === channel.id) return;
        if (this.connected) await this.disconnect();

        const grant = await this._requestGrant(channel);
        const room = new livekit.Room();
        await room.connect(grant.endpoint, grant.token, { autoSubscribe: false, dynacast: true });

        const source = new livekit.AudioSource(SAMPLE_RATE, CHANNELS);
        const track = livekit.LocalAudioTrack.createAudioTrack('asphodel-music', source);
        const publishOptions = new livekit.TrackPublishOptions();
        publishOptions.source = livekit.TrackSource.SOURCE_MICROPHONE;
        await room.localParticipant.publishTrack(track, publishOptions);

        this.room = room;
        this.source = source;
        this.track = track;
        this.channel = channel;
        this.connectionId = grant.connection_id || null;
        try {
            if (!this.client.micupVoiceConnections) this.client.micupVoiceConnections = new Map();
            if (this.connectionId) this.client.micupVoiceConnections.set(String(channel.guild.id), this.connectionId);
        } catch {}
    }

    _requestGrant(channel: any): Promise<any> {
        const guildId = channel.guild.id;
        const channelId = channel.id;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                this.client.off('raw', onRaw);
                reject(new Error('Ses kanalı için LiveKit izni 20 saniye içinde gelmedi.'));
            }, 20000);

            const onRaw = (packet: any) => {
                if (!packet || packet.t !== 'VOICE_SERVER_UPDATE') return;
                const data = packet.d || {};
                if (String(data.guild_id || '') !== String(guildId)) return;
                if (String(data.channel_id || '') !== String(channelId)) return;
                clearTimeout(timer);
                this.client.off('raw', onRaw);
                resolve(data);
            };

            this.client.on('raw', onRaw);
            channel.guild.shard.send({
                op: 4,
                d: { guild_id: guildId, channel_id: channelId, self_mute: false, self_deaf: false }
            });
        });
    }

    async disconnect(): Promise<void> {
        this.stop('disconnect');
        if (this.track) {
            try { await this.track.close(); } catch {}
        }
        if (this.room) {
            try { await this.room.disconnect(); } catch {}
        }
        this.room = null;
        this.source = null;
        this.track = null;
        if (this.channel) {
            const guildId = String(this.channel.guild.id);
            const connectionId = this.connectionId || this.client.micupVoiceConnections?.get(guildId) || null;
            const payload: any = { guild_id: guildId, channel_id: null };
            if (connectionId) payload.connection_id = connectionId;
            try { this.channel.guild.shard.send({ op: 4, d: payload }); } catch {}
        }
        this.channel = null;
        this.connectionId = null;
    }

    /** Dönen promise parça bittiğinde bir sebep dizesiyle çözülür. */
    async play(track: any, options: any = {}): Promise<string> {
        if (!this.room || !this.source) throw new Error('Ses kanalına bağlı değilim.');
        this.stop('previous');

        const token = Symbol('play');
        this.playToken = token;
        this.playedSamples = 0;
        this.startOffsetMs = Math.max(0, Number(options.seek) || 0) * 1000;
        this.paused = false;
        this.pausedAt = null;
        this.pauseWaiters.splice(0).forEach(resolve => resolve());

        let endedResolve: (reason: string) => void = () => {};
        this.ended = new Promise(resolve => { endedResolve = resolve; });

        const seek = Number(options.seek) || 0;
        const spawnedAt = Date.now();

        let yt: any = null;
        const ffmpegArgs: string[] = ['-nostdin'];
        if (seek > 0) ffmpegArgs.push('-ss', String(seek));
        if (track.streamUrl) {
            if (track.streamHeaders) ffmpegArgs.push('-headers', track.streamHeaders);
            ffmpegArgs.push('-i', track.streamUrl);
        } else {
            yt = spawn(ytdlpPath(), [
                '--no-warnings', '--quiet', '--no-part', '--no-playlist',
                '-f', AUDIO_FORMAT, '-o', '-', track.url || track.title
            ], { stdio: ['ignore', 'pipe', 'pipe'] });
            ffmpegArgs.push('-i', 'pipe:0');
        }
        ffmpegArgs.push('-f', 's16le', '-acodec', 'pcm_s16le', '-ac', String(CHANNELS), '-ar', String(SAMPLE_RATE), 'pipe:1');

        const ff = spawn(ffmpegPath(), ffmpegArgs, { stdio: [yt ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
        if (yt) yt.stdout.pipe(ff.stdin);
        this.processes = yt ? [yt, ff] : [ff];
        let stderr = '';
        ff.stderr.on('data', (chunk: any) => { stderr = (stderr + chunk.toString()).slice(-2000); });
        if (yt) yt.stderr.on('data', () => {});

        this._pump(token, ff.stdout, endedResolve, stderr, ff, yt).catch(error => {
            console.error('[VOICE PUMP]', error);
            endedResolve('error');
        });

        const deadline = Date.now() + 15000;
        while (this.playToken === token && this.playedSamples === 0 && Date.now() < deadline) {
            await sleep(50);
        }
        if (this.playedSamples === 0) {
            this.stop('error');
            throw new Error(`Ses akışı başlatılamadı.${stderr ? ` (${stderr.slice(-200)})` : ''}`);
        }
        console.log(`[MICUP SES] ilk-kare=${Date.now() - spawnedAt}ms ${track.streamUrl ? '(direkt URL)' : '(yt-dlp)'}`);
        if (typeof options.onStart === 'function') {
            try { options.onStart(); } catch (error) { console.error('[VOICE ONSTART]', error); }
        }
        return this.ended;
    }

    async _pump(token: any, stream: any, endedResolve: (reason: string) => void, stderr: string, ffmpegProcess: any, ytdlpProcess: any) {
        let carry = Buffer.alloc(0);
        const startedAt = Date.now();
        let pausedAccum = 0;

        for await (const chunk of stream) {
            if (this.playToken !== token) break;
            carry = Buffer.concat([carry, chunk]);

            while (carry.length >= FRAME_BYTES && this.playToken === token) {
                const bytes = carry.subarray(0, FRAME_BYTES);
                carry = carry.subarray(FRAME_BYTES);

                if (this.paused) {
                    await new Promise<void>(resolve => this.pauseWaiters.push(resolve));
                    if (this.pausedAt) {
                        pausedAccum += Date.now() - this.pausedAt;
                        this.pausedAt = null;
                    }
                }
                if (this.playToken !== token) break;

                const target = startedAt + pausedAccum + Math.floor((this.playedSamples * 1000) / SAMPLE_RATE);
                const wait = target - Date.now();
                if (wait > 2) await sleep(wait);
                if (this.playToken !== token) break;

                const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
                const samples = new Int16Array(copy);
                const gain = Math.max(0, Math.min(1.5, this.volume / 100));
                if (gain !== 1) {
                    for (let i = 0; i < samples.length; i++) {
                        const value = Math.round(samples[i] * gain);
                        samples[i] = Math.max(-32768, Math.min(32767, value));
                    }
                }

                const frame = new livekit.AudioFrame(samples, SAMPLE_RATE, CHANNELS, FRAME_SAMPLES);
                await this.source.captureFrame(frame);
                this.playedSamples += FRAME_SAMPLES;
            }
        }

        if (this.playToken === token) {
            const failed = (ffmpegProcess && ffmpegProcess.exitCode) || (ytdlpProcess && ytdlpProcess.exitCode);
            endedResolve(failed ? 'error' : 'finished');
        } else endedResolve(this.stopReason || 'stop');
    }

    stop(reason = 'stop') {
        this.stopReason = reason;
        this.playToken = Symbol('stopped');
        this.paused = false;
        this.pauseWaiters.splice(0).forEach(resolve => resolve());
        for (const child of this.processes) {
            if (!child.killed) {
                try { child.kill('SIGTERM'); } catch {}
            }
        }
        this.processes = [];
    }

    setPaused(paused: boolean) {
        if (this.paused === paused) return;
        this.paused = paused;
        if (paused) this.pausedAt = Date.now();
        else this.pauseWaiters.splice(0).forEach(resolve => resolve());
    }

    setVolume(volume: number) {
        this.volume = Math.max(0, Math.min(150, Number(volume) || 0));
        return true;
    }
}
