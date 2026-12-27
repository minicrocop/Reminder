import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/AppText';

import { theme } from '@/constants/theme';
import { DAY_OPTIONS } from '@/lib/schedule';

type Props = {
  days: number;
  onChange: (days: number) => void;
};

export function DayChips({ days, onChange }: Props) {
  return (
    <View style={styles.row}>
      {DAY_OPTIONS.map((day) => {
        const selected = (days & day.bit) !== 0;
        return (
          <Pressable
            key={day.key}
            accessibilityRole="button"
            accessibilityLabel={day.name}
            accessibilityState={{ selected }}
            onPress={() => onChange(selected ? days & ~day.bit : days | day.bit)}
            style={[styles.chip, selected && styles.chipSelected]}>
            <Text style={[styles.label, selected && styles.labelSelected]}>{day.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  chip: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.cardRaised,
    borderWidth: 1,
    borderColor: theme.line,
  },
  chipSelected: {
    backgroundColor: theme.green,
    borderColor: theme.green,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.text,
  },
  labelSelected: {
    color: theme.greenInk,
  },
});
