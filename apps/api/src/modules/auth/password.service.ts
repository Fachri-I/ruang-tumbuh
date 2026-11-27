import { Injectable } from "@nestjs/common";
import argon2 from "argon2";

/**
 * Parameter Argon2id sesuai S-01. Nilai ini boleh dinaikkan setelah diukur
 * di server produksi, tetapi tidak boleh diturunkan.
 */
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

@Injectable()
export class PasswordService {
  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  verify(passwordHash: string, password: string): Promise<boolean> {
    return argon2.verify(passwordHash, password);
  }

  needsRehash(passwordHash: string): boolean {
    return argon2.needsRehash(passwordHash, ARGON2_OPTIONS);
  }
}
