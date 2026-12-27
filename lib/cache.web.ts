import type { Snapshot } from './types';

export async function readCache(_userId: string): Promise<Snapshot | null> {
  return null;
}

export async function writeCache(_userId: string, _snapshot: Snapshot): Promise<void> {}

export async function clearCache(): Promise<void> {}
