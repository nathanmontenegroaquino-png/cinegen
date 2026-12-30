import { Platform } from 'react-native';

export type Kind = 'filme' | 'série';
export type Scene = { id: number; title: string; description: string };

// No celular físico, defina EXPO_PUBLIC_API_URL com o IP do seu computador (ex.: http://192.168.0.10:3000).
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000');

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as any)?.error ?? `Erro ${res.status}`);
  return res.json() as Promise<T>;
}

export async function generateScript(kind: Kind, idea: string): Promise<Scene[]> {
  return (await post<{ scenes: Scene[] }>('/api/script', { kind, idea })).scenes;
}

export async function generateVideo(scenes: Scene[]): Promise<string> {
  const { url } = await post<{ url: string }>('/api/video', { scenes });
  return `${API_URL}${url}`;
}
