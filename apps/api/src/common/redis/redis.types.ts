/**
 * Operasi Redis minimal yang dipakai layanan autentikasi. Antarmuka ini
 * memudahkan pengujian tanpa server Redis sungguhan.
 */
export interface RedisClient {
  get(key: string): Promise<string | null>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  ttl(key: string): Promise<number>;
  del(...keys: string[]): Promise<number>;
  /** `SET key value EX seconds NX` untuk kunci jeda sekali pakai. */
  set(
    key: string,
    value: string,
    secondsToken: "EX",
    seconds: number,
    nx: "NX",
  ): Promise<"OK" | null>;
  /** `SETEX key seconds value` untuk cache dengan TTL. */
  setex(key: string, seconds: number, value: string): Promise<"OK">;
}

export const REDIS = Symbol("REDIS");
