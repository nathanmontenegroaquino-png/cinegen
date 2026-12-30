import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { API_URL, setApiUrl, generateScript, generateVideo, Kind, Scene } from './src/ai';

export default function App() {
  const [kind, setKind] = useState<Kind>('filme');
  const [idea, setIdea] = useState('');
  const [loading, setLoading] = useState(false);
  const [scenes, setScenes] = useState<Scene[]>([]);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [server, setServer] = useState(API_URL);

  async function run<T>(fn: () => Promise<T>, done: (v: T) => void) {
    setLoading(true);
    setError('');
    try {
      done(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro inesperado');
    } finally {
      setLoading(false);
    }
  }

  const onGenerate = () => {
    if (!idea.trim()) return;
    setVideoUrl(null);
    run(() => generateScript(kind, idea), setScenes);
  };
  const onVideo = () => run(() => generateVideo(scenes), setVideoUrl);

  return (
    <SafeAreaView style={s.container}>
      <StatusBar style="light" />
      <Text style={s.title}>🎬 CineGen</Text>

      <TextInput
        style={[s.input, { minHeight: 0, marginBottom: 12 }]}
        placeholder="URL do servidor (https://...)"
        placeholderTextColor="#888"
        autoCapitalize="none"
        autoCorrect={false}
        value={server}
        onChangeText={(v) => {
          setServer(v);
          setApiUrl(v);
        }}
      />

      <View style={s.row}>
        {(['filme', 'série'] as Kind[]).map((k) => (
          <TouchableOpacity
            key={k}
            style={[s.tab, kind === k && s.tabActive]}
            onPress={() => setKind(k)}
          >
            <Text style={s.tabText}>{k}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={s.input}
        placeholder="Descreva sua ideia..."
        placeholderTextColor="#888"
        value={idea}
        onChangeText={setIdea}
        multiline
      />

      <TouchableOpacity style={s.button} onPress={onGenerate} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Gerar</Text>}
      </TouchableOpacity>

      {scenes.length > 0 && (
        <TouchableOpacity style={[s.button, s.buttonAlt]} onPress={onVideo} disabled={loading}>
          <Text style={s.buttonText}>Gerar vídeo</Text>
        </TouchableOpacity>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
      {videoUrl && <Player url={videoUrl} />}

      <FlatList
        data={scenes}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingVertical: 12 }}
        renderItem={({ item }) => (
          <View style={s.card}>
            <Text style={s.cardTitle}>{item.title}</Text>
            <Text style={s.cardText}>{item.description}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

function Player({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return <VideoView player={player} style={s.video} nativeControls />;
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111', padding: 16, paddingTop: 48 },
  title: { color: '#fff', fontSize: 28, fontWeight: 'bold', marginBottom: 16 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: { flex: 1, padding: 10, borderRadius: 8, backgroundColor: '#222', alignItems: 'center' },
  tabActive: { backgroundColor: '#e50914' },
  tabText: { color: '#fff', textTransform: 'capitalize' },
  input: { backgroundColor: '#222', color: '#fff', borderRadius: 8, padding: 12, minHeight: 80 },
  button: { backgroundColor: '#e50914', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 12 },
  buttonAlt: { backgroundColor: '#444' },
  error: { color: '#ff6b6b', marginTop: 8 },
  video: { width: '100%', aspectRatio: 1, marginTop: 12, borderRadius: 8 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  card: { backgroundColor: '#1c1c1c', padding: 12, borderRadius: 8, marginBottom: 8 },
  cardTitle: { color: '#fff', fontWeight: 'bold', marginBottom: 4 },
  cardText: { color: '#ccc' },
});
