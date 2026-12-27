import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

// Server render uses `server`. The client snapshot uses `client` after hydration.
export function useClientOnlyValue<S, C>(server: S, client: C): S | C {
  return useSyncExternalStore<S | C>(
    subscribe,
    () => client,
    () => server
  );
}
