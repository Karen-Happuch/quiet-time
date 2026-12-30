// Turns a card's text into an MP3 in one voice. It runs in the admin's own browser:
// the open-source Kokoro model is downloaded from Hugging Face the first time and
// then kept by the browser, so no account, key or server is needed.
import { KokoroTTS } from 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm';

const VOICE = 'am_michael', SPEED = 0.9, MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let ttsPromise = null, lamePromise = null;

function loadEncoder() {
  return lamePromise || (lamePromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';
    s.onload = () => resolve(window.lamejs);
    s.onerror = () => { lamePromise = null; reject(new Error('The audio encoder did not load.')); };
    document.head.appendChild(s);
  }));
}

function loadVoice(report) {
  if (ttsPromise) return ttsPromise;
  const progress = p => { if (p && p.status === 'progress' && p.total && /\.onnx/.test(p.file || '')) report('getting the voice ready, ' + Math.round(100 * p.loaded / p.total) + '%'); };
  const start = device => KokoroTTS.from_pretrained(MODEL, {dtype: 'fp32', device, progress_callback: progress});
  ttsPromise = (async () => {
    // Use the graphics chip when the browser really has one (much faster); otherwise the plain processor.
    let fast = null;
    try { fast = navigator.gpu ? await navigator.gpu.requestAdapter() : null; } catch (e) {}
    if (fast) { try { return await start('webgpu'); } catch (e) {} }
    return start('wasm');
  })().catch(e => { ttsPromise = null; throw e; });
  return ttsPromise;
}

// What gets read aloud: titles and paragraphs, scripture boxes as "reference, then verse",
// highlighted words without their pop-up verse, and references spoken the natural way.
export function speechText(body) {
  const tidy = s => s
    .replace(/\s*\((KJV|ESV|NIV|NKJV|NLT|AMP|MSG|NASB|CSB)\)/g, '')
    .replace(/(\d+):(\d+)\s*[\u2013-]\s*(\d+)/g, '$1, verses $2 to $3')
    .replace(/(\d+):(\d+)/g, '$1, verse $2')
    .replace(/\bLORD\b/g, 'Lord')
    .replace(/(^|\n)\s*(\u2026|\.\.\.)\s*/g, '$1')
    .replace(/(\u2026|\.\.\.)/g, '.')
    .replace(/\s*\n\s*/g, ' ').replace(/\.\s*\./g, '.').trim();
  const stop = s => /[.!?:;"\u201d\u2019]$/.test(s) ? s : s + '.';
  return String(body || '')
    .replace(/\[\[([^|\]]+)\|[^\]]*\]\]/g, '$1')
    .split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => {
      if (p.startsWith('# ')) return stop(tidy(p.slice(2)));
      if (p.startsWith('> ')) { const lines = p.slice(2).split('\n'); return stop(tidy(lines[0])) + ' ' + stop(tidy(lines.slice(1).join('\n'))); }
      return stop(tidy(p));
    }).filter(p => p.replace(/[.\s]/g, ''));
}

// The model reads short stretches best, so long paragraphs go a few sentences at a time.
function pieces(p) {
  const out = []; let cur = '';
  for (const s of p.match(/[^.!?;]+[.!?;]+["\u201d\u2019)]*\s*|[^.!?;]+$/g) || [p]) {
    if (cur && (cur + s).length > 260) { out.push(cur.trim()); cur = ''; }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export async function make(body, report = () => {}) {
  const paragraphs = speechText(body);
  if (!paragraphs.length) throw new Error('There is no text to read.');
  report('getting the voice ready');
  const [tts, lame] = await Promise.all([loadVoice(report), loadEncoder()]);
  const parts = []; let rate = 24000, n = 0;
  for (const p of paragraphs) {
    report('reading part ' + (++n) + ' of ' + paragraphs.length);
    for (const piece of pieces(p)) {
      const a = await tts.generate(piece, {voice: VOICE, speed: SPEED});
      rate = a.sampling_rate || rate;
      parts.push(a.audio, new Float32Array(Math.round(rate * 0.15)));
    }
    parts.push(new Float32Array(Math.round(rate * 0.55)));
  }
  report('saving');
  const pcm = new Int16Array(parts.reduce((t, a) => t + a.length, 0)); let o = 0;
  for (const a of parts) for (let k = 0; k < a.length; k++) { const v = Math.max(-1, Math.min(1, a[k])); pcm[o++] = v < 0 ? v * 32768 : v * 32767; }
  const enc = new lame.Mp3Encoder(1, rate, 64), out = [], step = 1152 * 20;
  for (let k = 0; k < pcm.length; k += step) { const b = enc.encodeBuffer(pcm.subarray(k, k + step)); if (b.length) out.push(new Uint8Array(b)); }
  const end = enc.flush(); if (end.length) out.push(new Uint8Array(end));
  return new Blob(out, {type: 'audio/mpeg'});
}
