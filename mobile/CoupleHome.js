import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, doc, FieldPath, getFirestore, limit, onSnapshot, query, where } from '@react-native-firebase/firestore';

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
          const next = { status: 'ready', name: me.name || 'Você',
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
  label: { color: '#e4dce8', fontSize: 17 },
  value: { color: '#fff6fa', fontSize: 27, fontWeight: '700' },
  track: { height: 6, backgroundColor: '#434357', borderRadius: 3 },
  fill: { height: 6, backgroundColor: '#edaabe', borderRadius: 3 },
});
