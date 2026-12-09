import { LRUCache } from 'lru-cache';
import { logError } from './log-error';

export interface UpstreamCacheConfig<C, V extends object> {
  name: string;
  maxBytes: number;
  keyOf: (context: C) => string;
  ttlMsOf: (context: C) => number;
  load: (context: C) => Promise<V>;
}

export type UpstreamCache<C, V> = (context: C) => Promise<V>;

type Loader<V> = () => Promise<V>;

export function createUpstreamCache<C, V extends object>(
  config: UpstreamCacheConfig<C, V>,
): UpstreamCache<C, V> {
  const failingKeys = new Set<string>();

  const cache = new LRUCache<string, V, Loader<V>>({
    maxSize: config.maxBytes,
    sizeCalculation: (value) => Buffer.byteLength(JSON.stringify(value)),
    allowStale: true,
    noDeleteOnFetchRejection: true,
    ignoreFetchAbort: true,
    fetchMethod: async (key, staleValue, { context: load }) => {
      try {
        const value = await load();
        failingKeys.delete(key);
        return value;
      } catch (err) {
        if (staleValue !== undefined && !failingKeys.has(key)) {
          failingKeys.add(key);
          logError(`Serving stale ${config.name} for ${key}: its refresh failed`, err);
        }
        throw err;
      }
    },
  });

  return (context) =>
    cache.forceFetch(config.keyOf(context), {
      context: () => config.load(context),
      ttl: config.ttlMsOf(context),
    });
}
