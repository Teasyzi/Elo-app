import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, deleteField, doc, FieldPath, getFirestore, limit, onSnapshot, query, updateDoc, where } from '@react-native-firebase/firestore';

const moods = [
  ['amazing', '🥰 Apaixonado(a)'], ['happy', '😊 Bem'], ['calm', '😌 Tranquilo(a)'],
  ['low', '😔 Pra baixo'], ['angry', '😤 Estressado(a)'], ['talk', '💬 Quero conversar'],
];
const countdownIcons = [
  ['✈️', 'Viagem'], ['💑', 'Reencontro'], ['🎂', 'Aniversário'], ['🏖️', 'Praia'],
  ['💍', 'Compromisso'], ['🎉', 'Celebração'], ['🏠', 'Casa'], ['❤️', 'Coração'],
];
const millisecondsPerDay = 86400000;

function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function useLocalDay() {
  const [day, setDay] = useState(localDay);
  useEffect(() => {
    let timer;
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      setDay(localDay(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, midnight - now);
    }
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => { subscription.remove(); clearTimeout(timer); };
  }, []);
  return day;
}

function Today({ home, uid, day }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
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

function calendarDay(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return NaN;
  const time = Date.parse(`${isoDate}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === isoDate
    ? time / millisecondsPerDay : NaN;
}

function formatDateInput(input) {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

function Countdown({ home, uid, day }) {
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const countdownDay = calendarDay(home.countdownDate);
  const hasDate = Number.isFinite(countdownDay);
  const days = countdownDay - calendarDay(day);
  const formattedDate = hasDate ? home.countdownDate.split('-').reverse().join('/') : '';

  function finishEditing() {
    setDraft(null);
    setError('');
  }

  function startEditing() {
    setDraft({ title: home.countdownTitle, date: formattedDate, emoji: home.countdownEmoji || countdownIcons[0][0] });
  }

  async function writeCountdown(countdown) {
    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(getFirestore(), 'relationships', home.id), { countdown });
      finishEditing();
    } catch {
      setError('Não foi possível atualizar a contagem. Tente novamente.');
    } finally { setSaving(false); }
  }

  function save() {
    const title = draft.title.trim();
    const date = draft.date.split('/').reverse().join('-');
    const targetDay = calendarDay(date);
    if (!title) return setError('Dê um nome à contagem.');
    if (!Number.isFinite(targetDay)) return setError('Digite uma data válida no formato DD/MM/AAAA.');
    if (targetDay < calendarDay(localDay())) return setError('Escolha hoje ou uma data futura.');
    void writeCountdown({ title, date, emoji: draft.emoji, setBy: uid, updatedAt: Date.now() });
  }

  function confirmRemoval() {
    Alert.alert('Remover contagem?', 'Ela será removida para vocês dois.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => void writeCountdown(deleteField()) },
    ]);
  }

  const dayAmount = `${Math.abs(days).toLocaleString('pt-BR')} ${Math.abs(days) === 1 ? 'dia' : 'dias'}`;
  return <View style={s.card}>
    <Text accessibilityRole="header" style={s.value}>Contagem regressiva</Text>
    {hasDate ? <>
      <Text style={s.label}>{home.countdownEmoji || '⏳'} {home.countdownTitle}</Text>
      <Text style={s.subtitle}>{formattedDate} · {days === 0 ? 'Chegou o dia!' : days > 0 ? `Faltam ${dayAmount}` : `Foi há ${dayAmount}`}</Text>
    </> : !draft && <Text style={s.subtitle}>Escolham uma data especial para contar os dias juntos.</Text>}
    {draft ? <>
      <Text style={s.label}>Nome</Text>
      <TextInput accessibilityLabel="Nome da contagem" value={draft.title} maxLength={40} editable={!saving}
        placeholder="Nosso reencontro" placeholderTextColor="#c2afbe" style={s.input}
        onChangeText={title => setDraft(current => ({ ...current, title }))} />
      <Text style={s.label}>Data</Text>
      <TextInput accessibilityLabel="Data da contagem, dia, mês e ano" value={draft.date}
        inputMode="numeric" editable={!saving} placeholder="DD/MM/AAAA" placeholderTextColor="#c2afbe" style={s.input}
        onChangeText={value => setDraft(current => ({ ...current, date: formatDateInput(value) }))} />
      <Text style={s.label}>Ícone</Text>
      <View style={s.options}>{countdownIcons.map(([emoji, label]) =>
        <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={label} disabled={saving}
          accessibilityState={{ selected: emoji === draft.emoji, disabled: saving }}
          style={[s.option, emoji === draft.emoji && s.selected]}
          onPress={() => setDraft(current => ({ ...current, emoji }))}>
          <Text style={s.label}>{emoji}</Text>
        </Pressable>)}</View>
      {saving ? <Text accessibilityLiveRegion="polite" style={s.subtitle}>Sincronizando…</Text> : <View style={s.options}>
        <Action text="Salvar" onPress={save} />
        <Action text="Cancelar" onPress={finishEditing} />
        {home.countdownDate && <Action text="Remover contagem" onPress={confirmRemoval} />}
      </View>}
      {!!error && <Text accessibilityLiveRegion="polite" style={s.subtitle}>{error}</Text>}
    </> : <Action text={hasDate ? 'Editar contagem' : 'Criar contagem'} onPress={startEditing} />}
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
            countdownTitle: data.countdown?.title || '', countdownDate: data.countdown?.date || '', countdownEmoji: data.countdown?.emoji || '',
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
  const day = useLocalDay();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(home.since) ? home.since.split('-').reverse().join('/') : '';
  return <SafeAreaView style={s.page}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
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
      <Today key={`mood-${home.id}`} home={home} uid={uid} day={day} />
      {home.partner && <Countdown key={`countdown-${home.id}`} home={home} uid={uid} day={day} />}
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
  input: { minHeight: 48, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#343448', color: '#fff6fa', fontSize: 16 },
  label: { color: '#e4dce8', fontSize: 17 },
  value: { color: '#fff6fa', fontSize: 27, fontWeight: '700' },
  track: { height: 6, backgroundColor: '#434357', borderRadius: 3 },
  fill: { height: 6, backgroundColor: '#edaabe', borderRadius: 3 },
});
