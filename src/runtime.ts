import { config } from './config';

let cacheEnabled = config.cacheEnabled;
let singleFlightEnabled = config.singleFlightEnabled;
let cacheTtlSeconds = config.cacheTtlSeconds;
let invalidateOnWrite = true;

export const runtime = {
  get cacheEnabled(): boolean {
    return cacheEnabled;
  },
  set cacheEnabled(v: boolean) {
    cacheEnabled = v;
  },
  get singleFlightEnabled(): boolean {
    return singleFlightEnabled;
  },
  set singleFlightEnabled(v: boolean) {
    singleFlightEnabled = v;
  },
  get cacheTtlSeconds(): number {
    return cacheTtlSeconds;
  },
  set cacheTtlSeconds(v: number) {
    cacheTtlSeconds = v;
  },
  get invalidateOnWrite(): boolean {
    return invalidateOnWrite;
  },
  set invalidateOnWrite(v: boolean) {
    invalidateOnWrite = v;
  },
};
