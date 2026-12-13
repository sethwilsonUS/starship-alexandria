#!/usr/bin/env node
// Dry run by default. --record stores new performances in an editor-only
// cache. --publish packs reviewed takes without an API key or network calls.
import fs from 'node:fs';
import path from 'node:path';
import { model, survivorLines } from './lib/survivor-lines.mjs';

const args = process.argv.slice(2);
const manifestFile = 'public/audio/voices/manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const cache = process.env.VOICE_CACHE_DIR ?? '.asset-cache/voices';
const selected = args.filter((x) => !x.startsWith('--'));
const lines = survivorLines().filter((line) => !selected.length || selected.includes(line.lineId));
for (const id of selected)
  if (!lines.some((line) => line.lineId === id)) throw new Error('Unknown line ' + id);
const clips = new Map(manifest.clips.map((clip) => [clip.lineId, clip]));
const pending = lines.filter((line) => {
  const clip = clips.get(line.lineId);
  return (
    args.includes('--replace') ||
    clip?.generationHash !== line.generationHash ||
    !clip.formats.every((format) => fs.existsSync('public' + format.path))
  );
});
function source(line) {
  return path.join(
    cache,
    line.lineId + '-' + line.generationHash + (line.lineId === 'prologue.transmission' ? '.wav' : '.mp3'),
  );
}
const queue = pending.filter((line) => !line.original && !fs.existsSync(source(line)));
const characters = queue.reduce((n, line) => n + line.input.length, 0);
console.log(pending.length, 'changed,', queue.length, 'to record,', characters, 'input characters.');
for (const line of pending.filter((line) => line.original && !fs.existsSync(source(line)))) {
  console.log('Supply reviewed trailer audio:', source(line));
}

if (args.includes('--publish') && args.includes('--record'))
  throw new Error('Review the cache before publishing.');
if (args.includes('--record') && queue.length) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('Recording requires ELEVENLABS_API_KEY.');
  const request = async (endpoint, options = {}) => {
    const response = await fetch('https://api.elevenlabs.io/v1/' + endpoint, {
      ...options,
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(95000),
    });
    if (!response.ok) {
      const detail = (await response.json().catch(() => ({}))).detail;
      throw new Error(
        'ElevenLabs ' +
          response.status +
          ' ' +
          (detail?.status ?? '') +
          ' ' +
          (detail?.message ?? '').replaceAll(key, '[private]').slice(0, 170),
      );
    }
    return response;
  };
  const checkBalance = async (required) => {
    const sub = await (await request('user/subscription')).json();
    const available = sub.character_limit - sub.character_count;
    console.log('Plan credits remaining:', available);
    if (sub.status !== 'active' || !Number.isFinite(available) || available < required) {
      throw new Error('Insufficient included credits. No overage permitted.');
    }
  };
  fs.mkdirSync(cache, { recursive: true });
  // Leave a margin for any simultaneous use of this account. Never enable
  // metered billing. Check remaining credits again between small groups.
  const reserve = (n) => Math.ceil(n * 1.25) + 500;
  await checkBalance(reserve(characters));
  const record = async (line) => {
    const response = await request(
      'text-to-speech/' + encodeURIComponent(line.voiceId) + '/with-timestamps?output_format=mp3_44100_128',
      {
        method: 'POST',
        body: JSON.stringify({
          text: line.input,
          model_id: model,
          language_code: 'en',
          voice_settings: { stability: 0.5 },
        }),
      },
    );
    const { audio_base64, alignment } = await response.json();
    const audio = Buffer.from(audio_base64, 'base64');
    if (!audio.length) throw new Error('Empty recording for ' + line.lineId);
    const file = source(line);
    const cost = response.headers.get('character-cost');
    fs.writeFileSync(
      file + '.json',
      JSON.stringify({ lineId: line.lineId, input: line.input, cost, alignment }),
    );
    fs.writeFileSync(file, audio, { flag: 'wx' });
    console.log(line.lineId, line.voice, audio.length, 'bytes, credits:', cost);
  };
  for (let i = 0; i < queue.length; i += 2) {
    if (i && i % 12 === 0)
      await checkBalance(reserve(queue.slice(i).reduce((n, line) => n + line.input.length, 0)));
    await Promise.all(queue.slice(i, i + 2).map(record));
  }
  await checkBalance(0);
}

if (args.includes('--publish') && pending.length) {
  const { checkEncoder, mixVoice } = await import('./lib/mix-survivor-voice.mjs');
  checkEncoder();
  for (const line of pending)
    if (!fs.existsSync(source(line))) throw new Error('Missing reviewed take ' + source(line));
  // Avoid replacing good takes if any encoder or loudness check fails.
  const temp = fs.mkdtempSync(path.join(cache, 'mix-'));
  try {
    const updates = pending.map((line) => mixVoice(line, source(line), temp));
    for (const clip of updates) {
      for (const format of clip.formats) {
        const dest = path.join('public', format.path);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(path.join(temp, path.basename(dest)), dest);
      }
      clips.set(clip.lineId, clip);
    }
    const result = {
      version: 1,
      generatedAt: new Date().toISOString(),
      clips: [...clips.values()].sort((a, b) => a.lineId.localeCompare(b.lineId, 'en')),
    };
    fs.writeFileSync(manifestFile, JSON.stringify(result, null, 2) + '\n');
    console.log(updates.length, 'reviewed lines published.');
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
