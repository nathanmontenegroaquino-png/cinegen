import { Platform } from 'react-native';

export type Kind = 'filme' | 'série';
export type Scene = { id: number; title: string; description: string };

// No celular físico, defina EXPO_PUBLIC_API_URL com o IP do seu computador (ex.: http://192.168.0.10:3000).
export let API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000');

export function setApiUrl(url: string) {
  API_URL = url.trim().replace(/\/+$/, '');
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as any)?.error ?? `Erro ${res.status}`);
  return res.json() as Promise<T>;
}

function localScript(kind: Kind, idea: string): Scene[] {
  const unit = kind === 'filme' ? 'Cena' : 'Episódio';
  return ['Apresentação', 'Conflito', 'Virada', 'Clímax', 'Desfecho'].map((step, i) => ({
    id: i + 1,
    title: `${unit} ${i + 1} — ${step}`,
    description: `${step} da história baseada em: "${idea}".`,
  }));
}

// Se o servidor estiver fora do ar, gera um roteiro simples no próprio aparelho.
export async function generateScript(kind: Kind, idea: string): Promise<Scene[]> {
  try {
    return (await post<{ scenes: Scene[] }>('/api/script', { kind, idea })).scenes;
  } catch {
    return localScript(kind, idea);
  }
}

export async function generateVideo(scenes: Scene[]): Promise<string> {
  let url: string;
  try {
    ({ url } = await post<{ url: string }>('/api/video', { scenes }));
  } catch {
    throw new Error('Não foi possível conectar ao servidor de vídeo. Configure a URL do servidor e gere o APK de novo.');
  }
  return `${API_URL}${url}`;
}
