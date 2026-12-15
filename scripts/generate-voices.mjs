#!/usr/bin/env node
// Dry run by default. --record stores new performances in an editor-only
// cache. --publish packs reviewed takes without an API key or network calls.
import fs from 'node:fs';
import path from 'node:path';
import { recordingRequest, survivorLines } from './lib/survivor-lines.mjs';
import { narrationLines } from './lib/narration-lines.mjs';
import { navigationTakes, splitNavigationTake } from './lib/navigation-takes.mjs';

const args = process.argv.slice(2);
const flags = new Set(['--cast', '--record', '--publish', '--replace', '--split']);
for (const arg of args) {
  if (arg.startsWith('--') && !flags.has(arg)) throw new Error('Unknown option ' + arg);
}
const manifestFile = 'public/audio/voices/manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const cache = process.env.VOICE_CACHE_DIR ?? '.asset-cache/voices';
const selected = args.filter((x) => !x.startsWith('--'));
const all = args.includes('--cast') ? survivorLines() : [...survivorLines(), ...narrationLines()];
const lines = all.filter((line) => !selected.length || selected.includes(line.lineId));
for (const id of selected)
  if (!lines.some((line) => line.lineId === id)) throw new Error('Unknown line ' + id);
const clips = new Map(manifest.clips.map((clip) => [clip.lineId, clip]));
const pending = lines.filter((line) => {
  const clip = clips.get(line.lineId);
  return (
    args.includes('--replace') ||
    clip?.generationHash !== line.generationHash ||
    clip.textHash !== line.textHash ||
    !clip.formats.every((format) => fs.existsSync('public' + format.path))
  );
});
function source(line) {
  if (line.file) return line.file;
  const base = path.join(cache, line.lineId + '-' + line.generationHash);
  // An editor can supply a reviewed lossless edit for an existing take.
  const wave = line.lineId === 'prologue.transmission' || line.lineId.startsWith('nav.') || fs.existsSync(base + '.wav');
  return base + (wave ? '.wav' : '.mp3');
}
const missing = pending.filter((line) => !line.original && !fs.existsSync(source(line)));
const navigation = navigationTakes(missing.filter((line) => line.lineId.startsWith('nav.')), cache);
const queue = [
  ...missing.filter((line) => !line.lineId.startsWith('nav.')),
  ...navigation.filter((take) => !fs.existsSync(take.file)),
];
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
  const request = async (endpoint, options = {}, retries = 2) => {
    const response = await fetch('https://api.elevenlabs.io/v1/' + endpoint, {
      ...options,
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(240000),
    });
    if (!response.ok) {
      const detail = (await response.json().catch(() => ({}))).detail;
      // Only retry explicit refusals. A timeout after synthesis can still
      // mean a paid take was recorded, so leave ambiguous errors to review.
      // The first take for a Voice Library actor activates that voice. A
      // simultaneous second take can be rejected until activation finishes.
      const activating = response.status === 409 && detail?.status === 'already_running';
      const throttled = response.status === 429 &&
        ['rate_limited', 'too_many_concurrent_requests'].includes(detail?.status);
      if (retries && (activating || throttled)) {
        const delay = Number(response.headers.get('retry-after')) || (activating ? 5 : 60);
        console.log('ElevenLabs is busy. Retrying after', delay, 'seconds.');
        await new Promise((resolve) => setTimeout(resolve, delay * 1000));
        return request(endpoint, options, retries - 1);
      }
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
    const { endpoint, body } = recordingRequest(line.voiceId, line.input);
    const response = await request(endpoint, { method: 'POST', body: JSON.stringify(body) });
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
    // If one call fails, finish saving its neighbour before exiting.
    const results = await Promise.allSettled(queue.slice(i, i + 2).map(record));
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
  }
  await checkBalance(0);
}

if ((args.includes('--record') || args.includes('--split')) && navigation.length) {
  const { checkEncoder } = await import('./lib/mix-survivor-voice.mjs');
  checkEncoder();
  for (const take of navigation) splitNavigationTake(take, source);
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
