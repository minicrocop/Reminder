import { useSyncExternalStore } from 'react';

import { startOfLocalDay } from './schedule';

let day = startOfLocalDay(new Date());
let followedToday = day.getTime();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function syncHabitDay(now = new Date()) {
  const today = startOfLocalDay(now);
  if (today.getTime() === followedToday) return;
  if (day.getTime() === followedToday) {
    day = today;
    emit();
  }
  followedToday = today.getTime();
}

export function getHabitDay() {
  return day;
}

export function setHabitDay(next: Date) {
  syncHabitDay();
  const normalized = startOfLocalDay(next);
  if (normalized.getTime() === day.getTime()) return;
  day = normalized;
  emit();
}

export function subscribeHabitDay(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHabitDay() {
  return useSyncExternalStore(subscribeHabitDay, getHabitDay, getHabitDay);
}
