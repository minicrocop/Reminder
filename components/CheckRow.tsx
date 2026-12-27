import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  title: string;
  detail: string;
  overdue?: boolean;
  onCheck?: () => void;
  onPress?: () => void;
};

export function CheckRow({ title, detail, overdue = false, onCheck, onPress }: Props) {
  return (
    <View style={[styles.row, overdue && styles.overdue]}>
      {onCheck ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`Mark ${title} done`}
          onPress={onCheck}
          style={styles.check}>
          <View style={[styles.box, overdue && styles.boxOverdue]} />
        </Pressable>
      ) : null}
      <Pressable onPress={onPress} style={styles.body} disabled={!onPress}>
        <Text style={[styles.title, overdue && styles.overdueText]}>{title}</Text>
        <Text style={[styles.detail, overdue && styles.overdueText]}>{detail}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ddd',
    backgroundColor: '#fff',
  },
  overdue: {
    backgroundColor: '#fdecea',
  },
  check: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#1f6feb',
  },
  boxOverdue: {
    borderColor: '#c62828',
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#111',
  },
  detail: {
    fontSize: 14,
    color: '#555',
  },
  overdueText: {
    color: '#c62828',
  },
});
