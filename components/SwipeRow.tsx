import { createContext, use, useMemo, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/AppText';

import { theme } from '@/constants/theme';

const DELETE_WIDTH = 88;

type SwipeLockValue = {
  locked: boolean;
  setLocked: (locked: boolean) => void;
};

const SwipeLockContext = createContext<SwipeLockValue>({ locked: false, setLocked: () => undefined });

export function SwipeLockProvider({ children }: PropsWithChildren) {
  const [locked, setLocked] = useState(false);
  const value = useMemo(() => ({ locked, setLocked }), [locked]);
  return <SwipeLockContext.Provider value={value}>{children}</SwipeLockContext.Provider>;
}

export function useSwipeLock() {
  return use(SwipeLockContext);
}

function clamp(value: number) {
  return Math.min(0, Math.max(-DELETE_WIDTH, value));
}

export function SwipeRow({
  children,
  onDelete,
  label,
}: {
  children: ReactNode;
  onDelete: () => void;
  label: string;
}) {
  const { setLocked } = useSwipeLock();
  const [offset, setOffset] = useState(0);
  const [blockPress, setBlockPress] = useState(false);
  const offsetRef = useRef(0);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startOffsetRef = useRef(0);
  const draggingRef = useRef(false);
  const horizontalRef = useRef(false);
  const open = offset <= -DELETE_WIDTH / 2;

  function updateOffset(next: number) {
    offsetRef.current = next;
    setOffset(next);
  }

  function finishDrag() {
    if (horizontalRef.current) {
      updateOffset(offsetRef.current < -DELETE_WIDTH / 2 ? -DELETE_WIDTH : 0);
      setBlockPress(true);
    }
    draggingRef.current = false;
    horizontalRef.current = false;
    setLocked(false);
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Delete ${label}`}
        onPress={onDelete}
        style={styles.delete}>
        <Text style={styles.deleteText}>Delete</Text>
      </Pressable>
      <View
        style={[styles.front, { transform: [{ translateX: offset }] }]}
        onPointerDown={(event) => {
          startXRef.current = event.nativeEvent.pageX;
          startYRef.current = event.nativeEvent.pageY;
          startOffsetRef.current = offsetRef.current;
          draggingRef.current = true;
          horizontalRef.current = false;
        }}
        onPointerMove={(event) => {
          if (!draggingRef.current) return;
          const dx = event.nativeEvent.pageX - startXRef.current;
          const dy = event.nativeEvent.pageY - startYRef.current;
          if (!horizontalRef.current) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            if (Math.abs(dy) >= Math.abs(dx)) {
              draggingRef.current = false;
              return;
            }
            horizontalRef.current = true;
            setLocked(true);
          }
          updateOffset(clamp(startOffsetRef.current + dx));
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}>
        {children}
        {open || blockPress ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              updateOffset(0);
              setBlockPress(false);
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    borderRadius: 18,
  },
  front: {
    backgroundColor: theme.cardRaised,
  },
  delete: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: DELETE_WIDTH,
    backgroundColor: theme.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
