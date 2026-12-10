import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, doc, FieldPath, getFirestore, limit, onSnapshot, query, updateDoc, where } from '@react-native-firebase/firestore';

const moods = [
  ['amazing', '🥰 Apaixonado(a)'], ['happy', '😊 Bem'], ['calm', '😌 Tranquilo(a)'],
  ['low', '😔 Pra baixo'], ['angry', '😤 Estressado(a)'], ['talk', '💬 Quero conversar'],
];

function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function Today({ home, uid }) {
  const [day, setDay] = useState(localDay);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let timer;
    function refresh() {
      const now = new Date();
      setDay(localDay(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, midnight - now);
    }
    refresh();
    return () => clearTimeout(timer);
  }, []);
  const myMood = day === home.myMoodDay && moods.find(([id]) => id === home.myMood)?.[1];
  const partnerMood = day === home.partnerMoodDay && moods.find(([id]) => id === home.partnerMood)?.[1];
  async function choose(mood) {
    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(getFirestore(), 'relationships', home.id), new FieldPath('moodCheckins', uid),
        { mood, date: localDay(), updatedAt: Date.now() });
      setEditing(false);
    } catch { setError('Não foi possível salvar seu humor. Tente novamente.'); }
    finally { setSaving(false); }
  }
  return <View style={s.card}>
    <Text accessibilityRole="header" style={s.value}>Hoje no Elo</Text>
    <Text style={s.label}>Seu humor</Text>
    <Text style={s.subtitle}>{myMood || 'Você ainda não contou como está hoje.'}</Text>
    {home.partner && <Text style={s.subtitle}>{home.partner}{partnerMood ? ' · ' + partnerMood : ' ainda não compartilhou o humor de hoje.'}</Text>}
    {editing ? <>
      <View style={s.options}>{moods.map(([id, label]) =>
        <Pressable key={id} accessibilityRole="button" disabled={saving} accessibilityState={{ selected: label === myMood, disabled: saving }}
          style={[s.option, label === myMood && s.selected]} onPress={() => choose(id)}>
          <Text style={s.label}>{label}</Text>
        </Pressable>)}</View>
      {saving ? <Text style={s.subtitle}>Sincronizando…</Text> : <Action text="Cancelar" onPress={() => { setEditing(false); setError(''); }} />}
    </> : <Action text={myMood ? 'Alterar meu humor' : 'Contar como estou'} onPress={() => setEditing(true)} />}
    {!!error && <Text accessibilityLiveRegion="polite" style={s.subtitle}>{error}</Text>}
  </View>;
}

function useCouple(uid, attempt) {
  const [home, setHome] = useState({ status: 'loading' });
  useEffect(() => {
    const db = getFirestore();
    let stopProfile, stopCouple, generation = 0, target;
    function stop() {
      generation++;
      stopProfile?.();
      stopCouple?.();
      stopProfile = stopCouple = target = undefined;
    }
    function start() {
      if (stopProfile) return;
      const session = ++generation;
      function fail() {
        if (session !== generation) return;
        stop();
        setHome({ status: 'error' });
      }
      stopProfile = onSnapshot(doc(db, 'userProfiles', uid), profile => {
        if (session !== generation) return;
        const id = String(profile.data()?.coupleId || '').trim();
        if (target === id) return;
        stopCouple?.();
        target = id;
        setHome({ status: 'loading' });
        const ref = id ? doc(db, 'relationships', id) : query(collection(db, 'relationships'),
          where(new FieldPath('users', uid, 'name'), '!=', null), limit(2));
        stopCouple = onSnapshot(ref, { includeMetadataChanges: true }, snapshot => {
          if (session !== generation || target !== id) return;
          const data = id ? snapshot.data() : snapshot.docs[0]?.data();
          const me = data?.users?.[uid];
          if (!me) {
            setHome({ status: snapshot.metadata.fromCache ? 'checking' : 'empty' });
            return;
          }
          const partnerId = Object.keys(data.users).find(key => key !== uid);
          const raw = Number(data.stats?.synergy ?? 50);
          const next = { status: 'ready', name: me.name || 'Você', id: id || snapshot.docs[0].id,
            myMoodDay: data.moodCheckins?.[uid]?.date, myMood: data.moodCheckins?.[uid]?.mood,
            partnerMoodDay: data.moodCheckins?.[partnerId]?.date, partnerMood: data.moodCheckins?.[partnerId]?.mood,
            partner: partnerId ? data.users[partnerId]?.name || 'Seu amor' : '',
            since: data.relationshipStartDate || '', synergy: Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 50,
            cached: snapshot.metadata.fromCache };
          setHome(previous => Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
        }, () => { if (target === id) fail(); });
      }, fail);
    }
    if (AppState.currentState !== 'background') start();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') start();
      else stop();
    });
    return () => { subscription.remove(); stop(); };
  }, [uid, attempt]);
  return home;
}

function Action({ text, onPress }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={s.action}>
    <Text style={s.link}>{text}</Text>
  </Pressable>;
}

export default function CoupleHome({ uid, onProfile }) {
  const [attempt, retry] = useState(0);
  const home = useCouple(uid, attempt);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(home.since) ? home.since.split('-').reverse().join('/') : '';
  return <SafeAreaView style={s.page}><ScrollView contentContainerStyle={s.content}>
    <View style={s.top}><Text style={s.brand}>ELO</Text><Action text="Minha conta" onPress={onProfile} /></View>
    <Text style={s.heading} accessibilityRole="header">Nosso Elo</Text>
    {home.status === 'ready' ? <>
      <View style={s.cover}>
        <Text accessible={false} style={s.heart}>♥</Text>
        <Text style={s.names}>{home.name}{home.partner ? ' & ' + home.partner : ''}</Text>
        <Text style={s.subtitle}>{home.partner ? date ? 'Juntos desde ' + date : 'Data do relacionamento por definir' : 'Aguardando seu par entrar no Elo'}</Text>
      </View>
      <View style={s.card}><Text style={s.label}>Sinergia do casal</Text>
        <Text style={s.value}>{home.synergy} / 100</Text>
        <View style={s.track}><View style={[s.fill, { width: home.synergy + '%' }]} /></View>
      </View>
      <Today key={home.id} home={home} uid={uid} />
      {home.cached && <Text style={s.subtitle}>Exibindo os últimos dados salvos no aparelho.</Text>}
    </> : home.status === 'loading' ? <ActivityIndicator accessibilityLabel="Carregando seu Elo" color="#efb3bf" /> :
      <View style={s.card}><Text style={s.label}>{home.status === 'empty' ? 'Sua conta ainda não tem um Elo vinculado.' :
        home.status === 'checking' ? 'Aguardando conexão para confirmar seu Elo.' : 'Não foi possível carregar o seu Elo.'}</Text>
        <Action text="Tentar novamente" onPress={() => retry(n => n + 1)} /></View>}
  </ScrollView></SafeAreaView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#111321' },
  content: { padding: 22, gap: 20 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: '#edb3c0', fontSize: 18, fontWeight: '800', letterSpacing: 3 },
  action: { justifyContent: 'center', minHeight: 48, paddingHorizontal: 8 },
  link: { fontSize: 16, color: '#ffcbd7', fontWeight: '600' },
  heading: { color: '#fff6fa', fontSize: 34, fontWeight: '700' },
  cover: { borderRadius: 28, padding: 26, backgroundColor: '#432c40', gap: 10 },
  heart: { color: '#f3afbe', fontSize: 40 },
  names: { color: '#fff6fa', fontSize: 30, fontWeight: '700' },
  subtitle: { color: '#d7c4d0', fontSize: 16, lineHeight: 23 },
  card: { borderRadius: 22, padding: 22, backgroundColor: '#232538', gap: 10 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { padding: 12, minHeight: 48, justifyContent: 'center', borderRadius: 12, backgroundColor: '#343448' },
  selected: { backgroundColor: '#674254' },
  label: { color: '#e4dce8', fontSize: 17 },
  value: { color: '#fff6fa', fontSize: 27, fontWeight: '700' },
  track: { height: 6, backgroundColor: '#434357', borderRadius: 3 },
  fill: { height: 6, backgroundColor: '#edaabe', borderRadius: 3 },
});
