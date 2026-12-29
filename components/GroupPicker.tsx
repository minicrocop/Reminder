import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { Text } from '@/components/AppText';
import { theme } from '@/constants/theme';
import type { Group } from '@/lib/types';

const MAX_CUSTOM_GROUPS = 50;
const SCROLL_STEP = 220;

export function GroupPicker({
  groups,
  selectedId,
  onSelect,
}: {
  groups: Group[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const customCount = groups.filter((group) => !group.isDefault).length;
  const selected = groups.find((group) => group.id === selectedId) ?? null;
  const [hint, setHint] = useState<string | null>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const chipX = useRef<Record<string, number>>({});
  const [viewport, setViewport] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const overflow = contentWidth > viewport + 4;
  const canScrollLeft = overflow && offset > 4;
  const canScrollRight = overflow && offset + viewport < contentWidth - 4;

  function revealGroup(id: string | null) {
    if (!id) return;
    const x = chipX.current[id];
    if (x == null) return;
    scroller.current?.scrollTo({ x: Math.max(0, x - 12), animated: true });
  }

  useEffect(() => {
    revealGroup(selectedId);
  }, [selectedId, groups, contentWidth, viewport]);

  function scrollBy(delta: number) {
    const next = Math.max(0, Math.min(offset + delta, Math.max(0, contentWidth - viewport)));
    scroller.current?.scrollTo({ x: next, animated: true });
    setOffset(next);
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Group</Text>
      <View style={styles.row}>
        {overflow ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous groups"
            disabled={!canScrollLeft}
            onPress={() => scrollBy(-SCROLL_STEP)}
            style={[styles.arrow, !canScrollLeft && styles.arrowDisabled]}>
            <Text style={styles.arrowText}>‹</Text>
          </Pressable>
        ) : null}
        <ScrollView
          ref={scroller}
          horizontal
          nestedScrollEnabled
          directionalLockEnabled
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
          onContentSizeChange={(width) => setContentWidth(width)}
          onScroll={(event) => setOffset(event.nativeEvent.contentOffset.x)}
          scrollEventThrottle={16}
          style={styles.scroller}
          contentContainerStyle={styles.chips}>
          {groups.map((group) => {
            const active = group.id === selectedId;
            return (
              <Pressable
                key={group.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={group.name}
                onLayout={(event) => {
                  chipX.current[group.id] = event.nativeEvent.layout.x;
                  if (group.id === selectedId) revealGroup(group.id);
                }}
                onPress={() => {
                  setHint(null);
                  onSelect(active ? null : group.id);
                }}
                style={[styles.chip, active && styles.chipActive]}>
                <View style={[styles.dot, { backgroundColor: group.color }]} />
                <Text style={styles.chipText}>{group.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {overflow ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next groups"
            disabled={!canScrollRight}
            onPress={() => scrollBy(SCROLL_STEP)}
            style={[styles.arrow, !canScrollRight && styles.arrowDisabled]}>
            <Text style={styles.arrowText}>›</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New group"
          disabled={customCount >= MAX_CUSTOM_GROUPS}
          onPress={() => router.push('/group-form')}
          style={styles.action}>
          <Text style={styles.actionText}>+ New group</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit group"
          onPress={() => {
            if (!selected) {
              setHint('Choose a group to edit');
              return;
            }
            setHint(null);
            router.push({ pathname: '/group-form', params: { id: selected.id } });
          }}
          style={styles.action}>
          <Text style={styles.actionText}>Edit group</Text>
        </Pressable>
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {customCount >= MAX_CUSTOM_GROUPS ? <Text style={styles.hint}>You can add up to 50 groups.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  label: {
    fontSize: 14,
    color: theme.muted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scroller: {
    flex: 1,
  },
  chips: {
    gap: 8,
    paddingRight: 8,
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
    borderRadius: 18,
    paddingHorizontal: 12,
    minHeight: 40,
  },
  chipActive: {
    borderColor: theme.green,
    backgroundColor: '#16352C',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  chipText: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '600',
  },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.cardRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: {
    opacity: 0.35,
  },
  arrowText: {
    color: theme.text,
    fontSize: 22,
    fontWeight: '700',
    marginTop: -2,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  action: {
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 16,
    paddingHorizontal: 12,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '600',
  },
  hint: {
    color: theme.muted,
    fontSize: 13,
  },
});
