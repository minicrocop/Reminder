import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/AppText';

import { theme } from '@/constants/theme';

export function EmptyCard({ title, detail }: { title: string; detail: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.detail}>{detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.dash,
    backgroundColor: theme.card,
    borderRadius: 28,
    paddingVertical: 28,
    paddingHorizontal: 22,
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: theme.text,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  detail: {
    color: theme.muted,
    fontSize: 16,
    textAlign: 'center',
  },
});
