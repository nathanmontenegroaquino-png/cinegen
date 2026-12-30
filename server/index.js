const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');

const run = promisify(execFile);
const KEY = process.env.OPENAI_API_KEY;
const PORT = process.env.PORT || 3000;
const OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/videos', express.static(OUT));

async function openai(endpoint, body) {
  const res = await fetch(`https://api.openai.com/v1/${endpoint}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`OpenAI ${endpoint}: ${res.status} ${await res.text()}`);
  return res;
}

function mockScript(kind, idea) {
  const unit = kind === 'filme' ? 'Cena' : 'Episódio';
  return ['Apresentação', 'Conflito', 'Virada', 'Clímax', 'Desfecho'].map((step, i) => ({
    id: i + 1,
    title: `${unit} ${i + 1} — ${step}`,
    description: `${step} da história baseada em: "${idea}".`,
  }));
}

async function makeScript(kind, idea) {
  if (!KEY) return mockScript(kind, idea);
  const unit = kind === 'filme' ? 'cenas' : 'episódios';
  const res = await openai('chat/completions', {
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'user',
        content:
          `Crie um roteiro curto de ${kind} em português com 5 ${unit} para a ideia: "${idea}". ` +
          'Responda em JSON: {"scenes":[{"title":"...","description":"..."}]}',
      },
    ],
  });
  const data = await res.json();
  const { scenes } = JSON.parse(data.choices[0].message.content);
  return scenes.map((s, i) => ({ id: i + 1, title: s.title, description: s.description }));
}

async function makeImage(scene, file) {
  if (KEY) {
    const res = await openai('images/generations', {
      model: 'gpt-image-1',
      prompt: `Cena de cinema: ${scene.title}. ${scene.description}`,
      size: '1024x1024',
    });
    const data = await res.json();
    fs.writeFileSync(file, Buffer.from(data.data[0].b64_json, 'base64'));
  } else {
    await run('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'color=c=0x222222:s=1024x1024', '-frames:v', '1', file]);
  }
}

async function makeAudio(scene, file) {
  if (KEY) {
    const res = await openai('audio/speech', {
      model: 'gpt-4o-mini-tts',
      voice: 'alloy',
      input: scene.description,
      response_format: 'mp3',
    });
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  } else {
    await run('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '4', '-q:a', '9', file]);
  }
}

async function makeClip(scene, dir, i) {
  const img = path.join(dir, `${i}.png`);
  const aud = path.join(dir, `${i}.mp3`);
  const clip = path.join(dir, `${i}.mp4`);
  await Promise.all([makeImage(scene, img), makeAudio(scene, aud)]);
  await run('ffmpeg', [
    '-y', '-loop', '1', '-i', img, '-i', aud,
    '-c:v', 'libx264', '-tune', 'stillimage', '-c:a', 'aac', '-pix_fmt', 'yuv420p',
    '-vf', 'scale=720:720', '-r', '25', '-shortest', clip,
  ]);
  return clip;
}

app.post('/api/script', async (req, res) => {
  const { kind, idea } = req.body || {};
  if (!idea || !['filme', 'série'].includes(kind)) return res.status(400).json({ error: 'kind e idea são obrigatórios' });
  try {
    res.json({ scenes: await makeScript(kind, String(idea).slice(0, 500)) });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'Falha ao gerar roteiro' });
  }
});

app.post('/api/video', async (req, res) => {
  const scenes = (req.body && req.body.scenes) || [];
  if (!Array.isArray(scenes) || scenes.length === 0 || scenes.length > 10) {
    return res.status(400).json({ error: 'scenes deve ter de 1 a 10 itens' });
  }
  const id = crypto.randomUUID();
  const dir = path.join(OUT, id);
  fs.mkdirSync(dir, { recursive: true });
  try {
    const clips = [];
    for (let i = 0; i < scenes.length; i++) {
      const s = { title: String(scenes[i].title || '').slice(0, 200), description: String(scenes[i].description || '').slice(0, 1000) };
      clips.push(await makeClip(s, dir, i));
    }
    const list = path.join(dir, 'list.txt');
    fs.writeFileSync(list, clips.map((c) => `file '${c}'`).join('\n'));
    const final = path.join(OUT, `${id}.mp4`);
    await run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', final]);
    res.json({ url: `/videos/${id}.mp4` });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'Falha ao gerar vídeo' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

app.listen(PORT, () => console.log(`CineGen server em :${PORT} (IA ${KEY ? 'ligada' : 'mock'})`));
