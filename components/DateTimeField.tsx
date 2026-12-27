import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/AppText';
import { theme } from '@/constants/theme';

type Props = {
  label: string;
  value: Date;
  mode: 'date' | 'time';
  onChange: (value: Date) => void;
};

export function DateTimeField({ label, value, mode, onChange }: Props) {
  const [open, setOpen] = useState(Platform.OS === 'ios');

  function handleChange(event: DateTimePickerEvent, next?: Date) {
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'dismissed' || !next) return;
    onChange(next);
  }

  const text =
    mode === 'time'
      ? value.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
      : value.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      {Platform.OS === 'android' ? (
        <Pressable onPress={() => setOpen(true)} style={styles.button}>
          <Text style={styles.value}>{text}</Text>
        </Pressable>
      ) : (
        <Text style={styles.value}>{text}</Text>
      )}
      {open ? (
        <DateTimePicker
          value={value}
          mode={mode}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleChange}
          themeVariant="dark"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    color: theme.muted,
  },
  button: {
    minHeight: 44,
    justifyContent: 'center',
  },
  value: {
    fontSize: 18,
    color: theme.text,
    fontFamily: theme.fontFamily,
  },
});
