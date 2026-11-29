import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { decryptJson, encryptJson, hashPassword, newSessionToken, sha256Hex, verifyPassword } from "@/lib/security/crypto";

const key = randomBytes(32);

test("AES-256-GCM round trip, and the ciphertext does not contain the answers", () => {
  const answers = { part3: { SD1: 5, TS2: 3 }, note: "Others: freelance work" };
  const enc = encryptJson(answers, "answers:abc", key);
  assert.ok(!enc.includes("freelance"));
  assert.deepEqual(decryptJson(enc, "answers:abc", key), answers);
});

test("a payload cannot be read with another context, another key, or after tampering", () => {
  const enc = encryptJson({ a: 1 }, "answers:abc", key);
  assert.throws(() => decryptJson(enc, "answers:other-respondent", key));
  assert.throws(() => decryptJson(enc, "answers:abc", randomBytes(32)));
  const parts = enc.split(".");
  const body = Buffer.from(parts[3], "base64");
  body[0] ^= 1;
  parts[3] = body.toString("base64");
  assert.throws(() => decryptJson(parts.join("."), "answers:abc", key));
});

test("two encryptions of the same value differ (random IV)", () => {
  assert.notEqual(encryptJson({ a: 1 }, "x", key), encryptJson({ a: 1 }, "x", key));
});

test("scrypt password hashing", async () => {
  const hash = await hashPassword("correct horse battery");
  assert.match(hash, /^scrypt\$32768\$8\$3\$/);
  assert.equal(await verifyPassword("correct horse battery", hash), true);
  assert.equal(await verifyPassword("correct horse batterY", hash), false);
  assert.equal(await verifyPassword("anything", "not-a-hash"), false);
  assert.notEqual(await hashPassword("same"), await hashPassword("same"));
});

test("session tokens are random and only their hash is stored", () => {
  const t = newSessionToken();
  assert.ok(t.length >= 43);
  assert.notEqual(t, newSessionToken());
  assert.equal(sha256Hex(t).length, 64);
  assert.notEqual(sha256Hex(t), t);
});
