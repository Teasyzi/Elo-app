import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signOut } from '@react-native-firebase/auth';

import CoupleHome from './CoupleHome';

GoogleSignin.configure({
  webClientId: '107299510923-k9mf02b6fgnm992t2c9jh8fr9hrlokcs.apps.googleusercontent.com',
});

function Button({ children, onPress, disabled }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, (pressed || disabled) && { opacity: 0.65 }]}>
    <Text style={styles.buttonText}>{children}</Text>
  </Pressable>;
}

function Account() {
  const [user, setUser] = useState(undefined);
  const [profile, setProfile] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => onAuthStateChanged(getAuth(), setUser), []);
  useEffect(() => {
    if (!profile) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setProfile(false); return true; });
    return () => sub.remove();
  }, [profile]);

  async function login() {
    setBusy(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      if (isSuccessResponse(result)) {
        await signInWithCredential(getAuth(), GoogleAuthProvider.credential(result.data.idToken));
      }
    } catch {
      Alert.alert('Não foi possível entrar', 'Confira a conexão e tente novamente.');
    } finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true);
    try {
      await signOut(getAuth());
      setProfile(false);
      await GoogleSignin.signOut();
    } catch { Alert.alert('Falha ao sair', 'Tente novamente.'); }
    finally { setBusy(false); }
  }

  if (user && !profile) return <CoupleHome key={user.uid} uid={user.uid} onProfile={() => setProfile(true)} />;

  return <SafeAreaView style={styles.page}>
    <ScrollView contentContainerStyle={styles.content}>
      <Image accessible={false} source={require('./assets/elo.png')} style={styles.logo} />
      {user === undefined ? <ActivityIndicator color="#f5afbc" /> : <>
        <Text accessibilityRole="header" style={styles.title}>{user ? profile ? 'Minha conta' : 'Olá, ' + (user.displayName?.split(' ')[0] || 'bem-vindo') : 'Entre no ELO'}</Text>
        <Text style={styles.body}>{user ? profile ? [user.displayName, user.email].filter(Boolean).join('\n') : 'Você entrou com sua conta do ELO.' : 'Use a mesma conta Google que você já usa no ELO.'}</Text>
        {user && profile && <Button onPress={() => setProfile(false)}>Voltar ao início</Button>}
        <Button disabled={busy} onPress={user ? profile ? logout : () => setProfile(true) : login}>{busy ? 'Aguarde…' : user ? profile ? 'Sair da conta' : 'Minha conta' : 'Continuar com Google'}</Button>
      </>}
    </ScrollView>
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><StatusBar style="light" /><Account /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101322' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 28, gap: 18 },
  logo: { width: 72, height: 72, borderRadius: 18, marginBottom: 12 },
  title: { color: '#fff5f7', fontSize: 34, fontWeight: '700' },
  body: { color: '#d4cbd5', fontSize: 17, lineHeight: 25 },
  button: { backgroundColor: '#f4b5c0', minHeight: 50, justifyContent: 'center', alignItems: 'center', borderRadius: 14, padding: 12 },
  buttonText: { color: '#321d28', fontWeight: '700', fontSize: 16 },
});

