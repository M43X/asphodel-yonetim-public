/*
 * ASPHODEL - asphodel-micup
 * Official ASPHODEL project. All rights reserved.
 * Designed By STA
 */

/* Micup ses hattı + modül yükleme testi. Gerçek Micup bağlantısı kullanmaz. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { spawnSync } = require('child_process');
const Module = require('module');

const project = path.resolve(__dirname, '..');
const dist = path.join(project, 'dist', 'bot');

// @livekit/rtc-node yerine sahte oda kullanan stub.
const fakeLiveKit = {
    Room: class { async connect() {} async disconnect() {} localParticipant = { async publishTrack() {} }; },
    AudioSource: class { constructor() {} async captureFrame() {} },
    LocalAudioTrack: { createAudioTrack: () => ({ async close() {} }) },
    TrackPublishOptions: class {},
    TrackSource: { SOURCE_MICROPHONE: 1 },
    AudioFrame: class { constructor(samples, rate, channels, count) { Object.assign(this, { samples, rate, channels, count }); } }
};
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === '@livekit/rtc-node') return fakeLiveKit;
    return originalLoad.call(this, request, parent, isMain);
};

async function main() {
    for (const file of ['index.js', 'music/player.js', 'micup/extractor.js', 'micup/voice-session.js']) {
        assert.ok(fs.existsSync(path.join(dist, file)), `derlenmiş dosya yok: ${file}`);
    }

    const player = require(path.join(dist, 'music/player.js'));
    for (const name of ['play', 'skip', 'stop', 'pause', 'resume', 'setVolume', 'getQueueInfo', 'handleVoiceStateIdle']) {
        assert.strictEqual(typeof player[name], 'function', `player.${name} fonksiyon değil`);
    }
    const extractor = require(path.join(dist, 'micup/extractor.js'));
    assert.ok(extractor.resolve, 'extractor.resolve yok');

    const { VoiceSession } = require(path.join(dist, 'micup/voice-session.js'));
    const sent = [];
    const client = new EventEmitter();
    client.user = { id: 'bot-1' };
    client.micupVoiceConnections = new Map();
    const guild = { id: 'guild-1', shard: { send: packet => sent.push(packet) } };
    const channel = { id: 'channel-1', guild };
    const session = new VoiceSession(client, guild, { volume: 100 });
    session._requestGrant = async () => ({ endpoint: 'wss://example', token: 'x', connection_id: 'conn-1' });

    const wav = '/tmp/opencode/asphodel-selftest.wav';
    const ff = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', '1', wav]);
    assert.strictEqual(ff.status, 0, 'test WAV üretilemedi');

    await session.connect(channel);
    assert.ok(session.connected, 'LiveKit bağlantısı kurulamadı');
    assert.strictEqual(client.micupVoiceConnections.get('guild-1'), 'conn-1');

    let started = 0;
    const ended = await session.play({ title: 'test', streamUrl: wav }, { onStart: () => { started++; } });
    assert.strictEqual(ended, 'finished', `beklenmeyen bitiş: ${ended}`);
    assert.strictEqual(started, 1, 'onStart bir kez çağrılmalı');
    assert.ok(session.playedSamples > 0, 'PCM karesi üretilmedi');

    await session.disconnect();
    const leave = sent.find(p => p.op === 4 && p.d.channel_id === null && p.d.connection_id === 'conn-1');
    assert.ok(leave, 'connection_id ile ayrılma paketi gönderilmedi');

    console.log('[OK] Derleme, modüller, LiveKit oturumu, PCM akışı ve op 4 ayrılma');
    console.log('Self-test tamamlandı (gerçek Micup bağlantısı kullanılmadı).');
}

main().catch(error => {
    console.error('[FAIL]', error);
    process.exit(1);
});
