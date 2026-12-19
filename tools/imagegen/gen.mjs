#!/usr/bin/env node
// Генерация иллюстраций с референсами (фото + одобренные ассеты).
//   node tools/imagegen/gen.mjs <job> [--n 3] [--dry]
//   <job> — имя файла в tools/imagegen/jobs/ (без .json)
// Ключи берутся из .env.local (в .gitignore): GEMINI_API_KEY и/или OPENAI_API_KEY.
// Результаты: art/drafts/<job>/<время>-<k>.png + .json с промптом и референсами (без ключей).
// Одобренные картинки вручную переносятся в src/assets/characters/ и дальше только переиспользуются.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const jobName = args.find(a => !a.startsWith('--'));
const flag = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const DRY = !!flag('dry', false);
if (!jobName) { console.error('usage: node tools/imagegen/gen.mjs <job> [--n 3] [--dry]'); process.exit(1); }

// .env.local → process.env (значения никогда не печатаются)
const envFile = resolve(ROOT, '.env.local');
if (existsSync(envFile)) for (const line of readFileSync(envFile, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

const job = JSON.parse(readFileSync(resolve(ROOT, 'tools/imagegen/jobs', jobName + '.json'), 'utf8'));
const style = job.style ? readFileSync(resolve(ROOT, 'tools/imagegen', job.style), 'utf8').trim() : '';
const prompt = [style, job.prompt].filter(Boolean).join('\n\n');
const n = +flag('n', job.n || 1);
const provider = job.provider || 'gemini';
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const refs = (job.refs || []).map(p => {
  const abs = resolve(ROOT, p);
  if (!existsSync(abs)) throw new Error('нет референса: ' + p);
  return { path: p, abs, mime: MIME[extname(p).toLowerCase()] || 'image/png' };
});

async function gemini() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('нет GEMINI_API_KEY в .env.local');
  const model = job.model || 'gemini-nano-banana-3';
  const api = job.api || 'v1beta';
  const body = {
    contents: [{ parts: [{ text: prompt }, ...refs.map(r => ({ inline_data: { mime_type: r.mime, data: readFileSync(r.abs).toString('base64') } }))] }],
    generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: job.aspect || '3:4', imageSize: job.size || '2K' } }
  };
  const res = await fetch(`https://generativelanguage.googleapis.com/${api}/models/${model}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${JSON.stringify(json.error || json).slice(0, 600)}`);
  const parts = json.candidates?.[0]?.content?.parts || [];
  const imgs = parts.filter(p => !p.thought && (p.inlineData || p.inline_data)).map(p => p.inlineData || p.inline_data);
  const text = parts.filter(p => !p.thought && p.text).map(p => p.text).join('\n');
  if (!imgs.length) throw new Error('модель не вернула картинку. ' + (text || JSON.stringify(json.promptFeedback || json.candidates?.[0]?.finishReason || '')));
  const last = imgs[imgs.length - 1];
  return { b64: last.data, ext: (last.mimeType || last.mime_type || 'image/png').split('/')[1].replace('jpeg', 'jpg'), text, model };
}

async function openai() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('нет OPENAI_API_KEY в .env.local');
  const model = job.model || 'gpt-image-2.6-sunburst';
  const fd = new FormData();
  fd.append('model', model); fd.append('prompt', prompt);
  fd.append('size', job.openaiSize || '1024x1536'); fd.append('quality', job.quality || 'high');
  for (const r of refs) fd.append('image[]', new Blob([readFileSync(r.abs)], { type: r.mime }), basename(r.abs));
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: fd });
  const json = await res.json();
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${JSON.stringify(json.error || json).slice(0, 600)}`);
  return { b64: json.data[0].b64_json, ext: json.output_format || 'png', text: '', model };
}

console.log(`задание: ${jobName} · ${provider} · ${job.model || '(модель по умолчанию)'} · вариантов: ${n}`);
console.log('референсы:\n  ' + refs.map(r => r.path).join('\n  '));
if (DRY) { console.log('\n--- промпт ---\n' + prompt + '\n\n(--dry: запрос не отправлен)'); process.exit(0); }

const outDir = resolve(ROOT, 'art/drafts', jobName);
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
for (let k = 1; k <= n; k++) {
  try {
    const r = await (provider === 'openai' ? openai() : gemini());
    const file = `${outDir}/${stamp}-${k}.${r.ext}`;
    writeFileSync(file, Buffer.from(r.b64, 'base64'));
    writeFileSync(file.replace(/\.\w+$/, '.json'), JSON.stringify({ job: jobName, provider, model: r.model, prompt, refs: refs.map(x => x.path), note: r.text }, null, 2));
    console.log('✓', file.replace(ROOT + '/', ''));
  } catch (e) { console.error('✗ вариант ' + k + ':', e.message); }
}
