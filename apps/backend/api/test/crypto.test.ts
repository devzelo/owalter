import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, hotp, otpauthUri, totp, verifyTotp } from "../src/auth/totp.js";
import { createSecretBox } from "../src/lib/secret-box.js";
import { DEV_MFA_ENCRYPTION_KEY } from "../src/env.js";

describe("base32", () => {
  it("matches the well-known authenticator example", () => {
    const bytes = Buffer.from([0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x21, 0xde, 0xad, 0xbe, 0xef]);
    expect(base32Encode(bytes)).toBe("JBSWY3DPEHPK3PXP");
    expect(base32Decode("JBSWY3DPEHPK3PXP")).toEqual(bytes);
  });

  it("round-trips arbitrary bytes", () => {
    const bytes = Buffer.from(Array.from({ length: 37 }, (_, i) => (i * 73) % 256));
    expect(base32Decode(base32Encode(bytes))).toEqual(bytes);
  });
});

describe("TOTP (RFC 6238 SHA-1 test vectors, 6-digit)", () => {
  // RFC 6238 Appendix B: key "12345678901234567890"; the RFC lists 8-digit
  // codes, whose last six digits are the 6-digit codes authenticators show.
  const secret = base32Encode(Buffer.from("12345678901234567890", "ascii"));
  const vectors: [number, string][] = [
    [59, "287082"],
    [1111111109, "081804"],
    [1111111111, "050471"],
    [1234567890, "005924"],
    [2000000000, "279037"],
    [20000000000, "353130"],
  ];

  it.each(vectors)("t=%i → %s", (seconds, code) => {
    expect(totp(secret, seconds * 1000)).toBe(code);
  });

  it("matches the 8-digit RFC value for t=59", () => {
    expect(hotp(Buffer.from("12345678901234567890", "ascii"), 1, 8)).toBe("94287082");
  });
});

describe("verifyTotp", () => {
  const secret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
  const now = 1_800_000_000_000;
  const step = Math.floor(now / 30_000);

  it("accepts the current step and one either side (clock drift)", () => {
    for (const drift of [-1, 0, 1]) {
      const code = totp(secret, now + drift * 30_000);
      expect(verifyTotp(secret, code, 0, now)).toBe(step + drift);
    }
  });

  it("rejects codes two steps away", () => {
    expect(verifyTotp(secret, totp(secret, now - 60_000), 0, now)).toBeNull();
    expect(verifyTotp(secret, totp(secret, now + 60_000), 0, now)).toBeNull();
  });

  it("refuses a code whose step was already used (replay)", () => {
    const code = totp(secret, now);
    expect(verifyTotp(secret, code, step, now)).toBeNull();
  });

  it("builds an otpauth URI authenticator apps understand", () => {
    const uri = new URL(otpauthUri(secret, "admin@example.com"));
    expect(uri.protocol).toBe("otpauth:");
    expect(uri.searchParams.get("secret")).toBe(secret);
    expect(uri.searchParams.get("digits")).toBe("6");
  });
});

describe("secret box (AES-256-GCM)", () => {
  const box = createSecretBox(DEV_MFA_ENCRYPTION_KEY);

  it("round-trips and never stores the plaintext", () => {
    const sealed = box.seal("JBSWY3DPEHPK3PXP");
    expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
    expect(box.open(sealed)).toBe("JBSWY3DPEHPK3PXP");
    expect(box.seal("same")).not.toBe(box.seal("same")); // random IV
  });

  it("detects tampering", () => {
    const [v, iv, tag, data] = box.seal("secret").split(":");
    const flipped = Buffer.from(data!, "base64");
    flipped[0]! ^= 1;
    expect(() => box.open([v, iv, tag, flipped.toString("base64")].join(":"))).toThrow();
  });

  it("can't be opened with another key", () => {
    const other = createSecretBox(Buffer.alloc(32, 7).toString("base64"));
    expect(() => other.open(box.seal("secret"))).toThrow();
  });
});
