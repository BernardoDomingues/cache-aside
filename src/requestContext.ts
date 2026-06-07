import { AsyncLocalStorage } from 'node:async_hooks';

export type CacheOutcome = 'hit' | 'miss' | 'disabled';

export interface RequestCtx {
  outcome: CacheOutcome;
}

export const als = new AsyncLocalStorage<RequestCtx>();

export function markOutcome(outcome: CacheOutcome): void {
  const store = als.getStore();
  if (store) store.outcome = outcome;
}
