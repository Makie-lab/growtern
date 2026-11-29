/**
 * Encryption of answers, password hashing and session tokens.
 *
 * - Answers and scores are encrypted in the app with AES-256-GCM before they reach the
 *   database (Appendix D: "your answers are stored in encrypted form"). The key comes from
 *   DATA_ENCRYPTION_KEY in .env and never enters the database. SQL Server Express has no
 *   Transparent Data Encryption, so this is what keeps the promise on every database.
 * - Passwords are hashed with scrypt (Node's built-in crypto), with the parameters stored
 *   in the hash so they can be raised later.
 * - A session is a random 256-bit token; only its SHA-256 hash is stored.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

const scrypt = (password: string, salt: Buffer, keylen: number, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCb(password, salt, keylen, options, (err, key) => (err ? reject(err) : resolve(key))),
  );

// ───────────────────────────── AES-256-GCM ─────────────────────────────

const ENC_VERSION = "v1";

let cachedKey: Buffer | null = null;

/** The 32-byte data key from DATA_ENCRYPTION_KEY (base64). Throws a clear message when it is missing. */
export function dataKey(): Buffer {
  if (cachedKey) return cachedKey;
  const raw = process.env.DATA_ENCRYPTION_KEY ?? "";
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error(
      "DATA_ENCRYPTION_KEY is missing or not 32 bytes of base64. Run `npm run setup:env` to create .env, and keep a backup of the key: without it the stored answers cannot be read.",
    );
  }
  cachedKey = key;
  return key;
}

/** Test hook: forget the cached key (after changing process.env in tests). */
export function resetKeyCache() {
  cachedKey = null;
}

/** Encrypt a JSON value. `context` (for example the respondent UUID and field) is bound as associated data. */
export function encryptJson(value: unknown, context: string, key: Buffer = dataKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context, "utf8"));
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [ENC_VERSION, iv.toString("base64"), tag.toString("base64"), body.toString("base64")].join(".");
}

/** Decrypt a value written by encryptJson with the same context. Throws if it was changed or moved. */
export function decryptJson<T>(payload: string, context: string, key: Buffer = dataKey()): T {
  const [version, iv, tag, body] = payload.split(".");
  if (version !== ENC_VERSION || !iv || !tag || body === undefined) throw new Error("Unknown encrypted payload format");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
  decipher.setAAD(Buffer.from(context, "utf8"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  const text = Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8");
  return JSON.parse(text) as T;
}

// ───────────────────────────── Passwords (scrypt) ─────────────────────────────

/** OWASP-listed scrypt setting: N = 2^15, r = 8, p = 3 (about 32 MiB per hash). */
const SCRYPT = { N: 2 ** 15, r: 8, p: 3, keylen: 64 };

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 128 * 1024 * 1024 });
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, N, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const key = await scrypt(password, Buffer.from(salt, "base64"), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
    maxmem: 256 * 1024 * 1024,
  });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** A hash to compare against when the e-mail is unknown, so both paths take about the same time. */
let dummyHash: Promise<string> | null = null;
export function dummyPasswordHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  return dummyHash;
}

// ───────────────────────────── Session tokens ─────────────────────────────

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** A fresh random base64 key for DATA_ENCRYPTION_KEY. */
export function newDataKey(): string {
  return randomBytes(32).toString("base64");
}
