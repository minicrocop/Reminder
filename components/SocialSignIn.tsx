import * as AppleAuthentication from 'expo-apple-authentication';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { ResponseType, makeRedirectUri, useAuthRequest } from 'expo-auth-session';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/AppText';
import { theme } from '@/constants/theme';
import { useSession } from '@/lib/session';

WebBrowser.maybeCompleteAuthSession();

const googleIds = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
};

const appleClientId = process.env.EXPO_PUBLIC_APPLE_CLIENT_ID;

function googleReady() {
  if (Platform.OS === 'ios') return Boolean(googleIds.iosClientId || googleIds.webClientId);
  if (Platform.OS === 'android') return Boolean(googleIds.androidClientId || googleIds.webClientId);
  return Boolean(googleIds.webClientId);
}

type Props = {
  onError: (message: string | null) => void;
  onBusy: (busy: boolean) => void;
};

export function SocialSignIn({ onError, onBusy }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.or}>or</Text>
      {googleReady() ? (
        <GoogleButton onError={onError} onBusy={onBusy} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          onPress={() => onError('Google sign-in needs a client ID before it can open.')}
          style={styles.button}>
          <Text style={styles.buttonText}>Continue with Google</Text>
        </Pressable>
      )}
      {Platform.OS === 'ios' || appleClientId ? (
        <AppleButton onError={onError} onBusy={onBusy} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue with Apple"
          onPress={() => onError('Apple sign-in needs a client ID before it can open.')}
          style={styles.button}>
          <Text style={styles.buttonText}>Continue with Apple</Text>
        </Pressable>
      )}
    </View>
  );
}

function GoogleButton({ onError, onBusy }: Props) {
  const { signInWithProvider } = useSession();
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    ...googleIds,
    clientId: googleIds.webClientId,
    selectAccount: true,
  });

  useEffect(() => {
    if (!response) return;
    if (response.type === 'dismiss' || response.type === 'cancel') {
      onBusy(false);
      return;
    }
    if (response.type !== 'success' || !response.params.id_token) {
      onBusy(false);
      onError('Google sign-in did not finish');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        await signInWithProvider('google', response.params.id_token);
      } catch (caught) {
        if (!cancelled) onError(caught instanceof Error ? caught.message : 'Could not sign in with Google');
      } finally {
        if (!cancelled) onBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onBusy, onError, response, signInWithProvider]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      disabled={!request}
      onPress={async () => {
        onError(null);
        onBusy(true);
        const result = await promptAsync();
        if (result.type !== 'success') onBusy(false);
      }}
      style={styles.button}>
      <Text style={styles.buttonText}>Continue with Google</Text>
    </Pressable>
  );
}

function AppleButton({ onError, onBusy }: Props) {
  const { signInWithProvider } = useSession();
  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId: appleClientId ?? 'com.reminders.app',
      redirectUri: makeRedirectUri({ scheme: 'reminders' }),
      scopes: ['name', 'email'],
      responseType: ResponseType.IdToken,
      extraParams: { response_mode: 'fragment' },
      usePKCE: false,
    },
    {
      authorizationEndpoint: 'https://appleid.apple.com/auth/authorize',
      tokenEndpoint: 'https://appleid.apple.com/auth/token',
    }
  );

  useEffect(() => {
    if (Platform.OS === 'ios' || !response) return;
    if (response.type === 'dismiss' || response.type === 'cancel') {
      onBusy(false);
      return;
    }
    if (response.type !== 'success' || !response.params.id_token) {
      onBusy(false);
      onError('Apple sign-in did not finish');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        await signInWithProvider('apple', response.params.id_token);
      } catch (caught) {
        if (!cancelled) onError(caught instanceof Error ? caught.message : 'Could not sign in with Apple');
      } finally {
        if (!cancelled) onBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onBusy, onError, response, signInWithProvider]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue with Apple"
      disabled={Platform.OS !== 'ios' && !request}
      onPress={async () => {
        onError(null);
        onBusy(true);
        try {
          if (Platform.OS === 'ios') {
            const available = await AppleAuthentication.isAvailableAsync();
            if (!available) throw new Error('Apple sign-in is not available on this device');
            const credential = await AppleAuthentication.signInAsync({
              requestedScopes: [
                AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
                AppleAuthentication.AppleAuthenticationScope.EMAIL,
              ],
            });
            if (!credential.identityToken) throw new Error('Apple sign-in did not finish');
            await signInWithProvider('apple', credential.identityToken);
            onBusy(false);
            return;
          }
          const result = await promptAsync();
          if (result.type !== 'success') onBusy(false);
        } catch (caught) {
          onBusy(false);
          if (caught && typeof caught === 'object' && 'code' in caught && caught.code === 'ERR_REQUEST_CANCELED') return;
          onError(caught instanceof Error ? caught.message : 'Could not sign in with Apple');
        }
      }}
      style={styles.button}>
      <Text style={styles.buttonText}>Continue with Apple</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
    marginTop: 4,
  },
  or: {
    color: theme.faint,
    textAlign: 'center',
    fontSize: 14,
  },
  button: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.cardRaised,
    borderRadius: 16,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
});
