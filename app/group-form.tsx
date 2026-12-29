import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/components/AppText';
import { ColorPicker } from '@/components/ColorPicker';
import { theme } from '@/constants/theme';
import { useReminders } from '@/lib/reminders';

export default function GroupFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { snapshot } = useReminders();
  const existing = useMemo(() => snapshot.groups.find((group) => group.id === id), [id, snapshot.groups]);

  if (id && !existing) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.missing}>That group is no longer available.</Text>
      </SafeAreaView>
    );
  }

  return <GroupForm key={existing?.id ?? 'new'} existingName={existing?.name} existingColor={existing?.color} id={existing?.id} />;
}

function GroupForm({
  id,
  existingName,
  existingColor,
}: {
  id?: string;
  existingName?: string;
  existingColor?: string;
}) {
  const { saveGroup, removeGroup } = useReminders();
  const [name, setName] = useState(existingName ?? '');
  const [color, setColor] = useState(existingColor ?? '#3AA37B');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a group name');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveGroup({ name: trimmed, color }, id);
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the group');
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      await removeGroup(id);
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete the group');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.close}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{id ? 'Edit group' : 'New group'}</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Group name"
          placeholderTextColor={theme.faint}
          style={styles.input}
        />
        <Text style={styles.label}>Color</Text>
        <ColorPicker color={color} onChange={setColor} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" onPress={onSave} disabled={busy} style={styles.save}>
          <Text style={styles.saveText}>{busy ? 'Saving…' : 'Save group'}</Text>
        </Pressable>
        {id ? (
          <Pressable accessibilityRole="button" onPress={onDelete} disabled={busy} style={styles.delete}>
            <Text style={styles.deleteText}>Delete group</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  close: {
    borderWidth: 1.5,
    borderColor: '#D5DDD8',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 76,
    alignItems: 'center',
  },
  closeText: {
    color: theme.green,
    fontSize: 17,
    fontWeight: '700',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: theme.text,
    fontSize: 20,
    fontWeight: '700',
  },
  headerSpacer: {
    minWidth: 76,
  },
  content: {
    padding: 20,
    gap: 12,
    paddingBottom: 40,
  },
  label: {
    color: theme.muted,
    fontSize: 14,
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
  save: {
    marginTop: 8,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: theme.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    color: theme.greenInk,
    fontSize: 17,
    fontWeight: '700',
  },
  delete: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: theme.danger,
    fontSize: 16,
    fontWeight: '700',
  },
  error: {
    color: theme.danger,
  },
  missing: {
    color: theme.muted,
    padding: 24,
  },
});
