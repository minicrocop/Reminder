import { StyleSheet, Text, View } from 'react-native';

type Props = {
  label: string;
  value: Date;
  mode: 'date' | 'time';
  onChange: (value: Date) => void;
};

function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function DateTimeField({ label, value, mode, onChange }: Props) {
  const inputValue =
    mode === 'time'
      ? `${pad(value.getHours())}:${pad(value.getMinutes())}`
      : `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <input
        aria-label={label}
        type={mode === 'time' ? 'time' : 'date'}
        value={inputValue}
        onChange={(event) => {
          const next = new Date(value);
          if (mode === 'time') {
            const [hours, minutes] = event.target.value.split(':').map(Number);
            if (Number.isFinite(hours) && Number.isFinite(minutes)) next.setHours(hours, minutes, 0, 0);
          } else {
            const [year, month, day] = event.target.value.split('-').map(Number);
            if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
              next.setFullYear(year, month - 1, day);
            }
          }
          onChange(next);
        }}
        style={{ fontSize: 18, padding: 8 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    color: '#555',
  },
});
