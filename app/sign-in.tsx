import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/components/AppText';
import { SocialSignIn } from '@/components/SocialSignIn';
import { theme } from '@/constants/theme';
import { useSession } from '@/lib/session';

export default function SignInScreen() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
      router.replace('/');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.plus}>
          <Text style={styles.plusMark}>+</Text>
        </View>
        <Text style={styles.title}>Remember</Text>
        <Text style={styles.subtitle}>Sign in to see your reminders on this device and on the web.</Text>
        <TextInput
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="Email"
          placeholderTextColor={theme.faint}
          value={email}
          onChangeText={setEmail}
          style={styles.input}
        />
        <TextInput
          placeholder="Password"
          placeholderTextColor={theme.faint}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          style={styles.input}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable onPress={onSubmit} disabled={busy} style={styles.button}>
          <Text style={styles.buttonText}>{busy ? 'Signing in…' : 'Sign in'}</Text>
        </Pressable>
        <SocialSignIn onError={setError} onBusy={setBusy} />
        <Link href="/sign-up" style={styles.link}>
          Create an account
        </Link>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  plus: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: theme.greenDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusMark: {
    color: '#F4FFFB',
    fontSize: 32,
    fontWeight: '500',
    marginTop: -2,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: theme.text,
  },
  subtitle: {
    fontSize: 16,
    color: theme.muted,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
    color: theme.text,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 48,
    fontSize: 16,
  },
  button: {
    backgroundColor: theme.green,
    borderRadius: 16,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: theme.greenInk,
    fontSize: 16,
    fontWeight: '700',
  },
  error: {
    color: theme.danger,
  },
  link: {
    color: theme.green,
    textAlign: 'center',
    marginTop: 8,
    fontFamily: theme.fontFamily,
  },
});
