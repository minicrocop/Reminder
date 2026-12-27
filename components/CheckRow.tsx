import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/AppText';
import { theme } from '@/constants/theme';
import type { HabitStatus } from '@/lib/schedule';

type Props = {
  title: string;
  detail: string;
  overdue?: boolean;
  status?: HabitStatus;
  groupName?: string | null;
  groupColor?: string | null;
  onCheck?: () => void;
  onUncheck?: () => void;
  onSkip?: () => void;
  onPress?: () => void;
};

function strikeColor(status: HabitStatus | undefined, overdue: boolean) {
  if (status === 'done') return theme.green;
  if (status === 'skipped') return theme.yellow;
  if (overdue) return theme.danger;
  return null;
}

export function CheckRow({
  title,
  detail,
  overdue = false,
  status = 'pending',
  groupName,
  groupColor,
  onCheck,
  onUncheck,
  onSkip,
  onPress,
}: Props) {
  const line = strikeColor(status, overdue);
  const done = status === 'done';
  const skipped = status === 'skipped';
  const canCheck = Boolean(onCheck) && !done;
  const canUncheck = Boolean(onUncheck) && (done || skipped);
  const strike = line
    ? { textDecorationLine: 'line-through' as const, textDecorationColor: line, color: line }
    : null;

  return (
    <View style={[styles.row, overdue && styles.overdue, done && styles.done, skipped && styles.skipped]}>
      {onCheck || onUncheck || done || skipped ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={
            canUncheck ? `Uncheck ${title}` : skipped ? `Mark ${title} done` : done ? `${title} done` : `Mark ${title} done`
          }
          onPress={canUncheck ? onUncheck : canCheck ? onCheck : undefined}
          disabled={!canCheck && !canUncheck}
          style={styles.check}>
          <View
            style={[
              styles.box,
              overdue && styles.boxOverdue,
              status === 'done' && styles.boxDone,
              status === 'skipped' && styles.boxSkipped,
            ]}>
            {status === 'done' ? <Text style={styles.mark}>✓</Text> : null}
            {status === 'skipped' ? <Text style={styles.skipMark}>–</Text> : null}
          </View>
        </Pressable>
      ) : null}
      <Pressable onPress={onPress} style={styles.body} disabled={!onPress}>
        <Text style={[styles.title, overdue && styles.overdueText, strike]}>{title}</Text>
        <Text style={[styles.detail, overdue && styles.overdueText, strike]}>{detail}</Text>
        {groupName ? (
          <View style={styles.groupRow}>
            <View style={[styles.groupDot, { backgroundColor: groupColor ?? theme.green }]} />
            <Text style={[styles.group, overdue && styles.overdueText, strike]}>{groupName}</Text>
          </View>
        ) : null}
      </Pressable>
      {skipped && onCheck ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Mark ${title} done`} onPress={onCheck} style={styles.doneAction}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      ) : null}
      {done && onUncheck ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Uncheck ${title}`} onPress={onUncheck} style={styles.uncheck}>
          <Text style={styles.uncheckText}>Uncheck</Text>
        </Pressable>
      ) : null}
      {onSkip && status === 'pending' ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Skip ${title}`} onPress={onSkip} style={styles.skip}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: theme.cardRaised,
    borderWidth: 1,
    borderColor: theme.line,
  },
  overdue: {
    backgroundColor: theme.dangerBg,
    borderColor: '#5A332E',
  },
  done: {
    borderColor: theme.greenDeep,
  },
  skipped: {
    borderColor: '#5A4A22',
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
    borderColor: theme.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOverdue: {
    borderColor: theme.danger,
  },
  boxDone: {
    backgroundColor: theme.green,
    borderColor: theme.green,
  },
  boxSkipped: {
    borderColor: theme.yellow,
  },
  mark: {
    color: theme.greenInk,
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },
  skipMark: {
    color: theme.yellow,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 16,
  },
  body: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: theme.text,
  },
  detail: {
    fontSize: 14,
    color: theme.muted,
  },
  overdueText: {
    color: theme.danger,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  groupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  group: {
    fontSize: 13,
    color: theme.muted,
    fontWeight: '600',
  },
  skip: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    color: theme.yellow,
    fontSize: 14,
    fontWeight: '700',
  },
  doneAction: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.greenDeep,
    backgroundColor: '#16352C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    color: theme.green,
    fontSize: 14,
    fontWeight: '700',
  },
  uncheck: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uncheckText: {
    color: theme.muted,
    fontSize: 14,
    fontWeight: '700',
  },
});
