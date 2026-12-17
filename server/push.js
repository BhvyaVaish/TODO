import crypto from "node:crypto";

function b64u(buf) {
  return Buffer.from(buf).toString("base64url");
}

function b64uDecode(s) {
  return Buffer.from(String(s || ""), "base64url");
}

/** Generate a fresh P-256 VAPID keypair in URL-safe base64 format. */
export function generateVapidKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = privateKey.export({ format: "jwk" });
  const x = b64uDecode(jwk.x);
  const y = b64uDecode(jwk.y);
  const d = b64uDecode(jwk.d);
  const rawPub = Buffer.concat([Buffer.from([0x04]), x, y]);
  return {
    publicKey: b64u(rawPub),
    privateKey: b64u(d)
  };
}

/** Load VAPID configuration from env vars or explicit overrides. */
export function getVapidConfig(overrides = {}) {
  const publicKey = String(overrides.publicKey ?? process.env.VAPID_PUBLIC_KEY ?? "").trim();
  const privateKey = String(overrides.privateKey ?? process.env.VAPID_PRIVATE_KEY ?? "").trim();
  const subject = String(overrides.subject ?? process.env.VAPID_SUBJECT ?? "mailto:sidekick@localhost").trim();
  return {
    enabled: !!(publicKey && privateKey),
    publicKey,
    privateKey,
    subject
  };
}

function privateKeyFromVapid(publicKeyB64u, privateKeyB64u) {
  if (privateKeyB64u.includes("BEGIN ")) {
    return crypto.createPrivateKey(privateKeyB64u);
  }
  const pubRaw = b64uDecode(publicKeyB64u);
  const privRaw = b64uDecode(privateKeyB64u);
  if (pubRaw.length !== 65 || pubRaw[0] !== 0x04 || privRaw.length !== 32) {
    throw new Error("Invalid VAPID P-256 keypair format");
  }
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: b64u(pubRaw.subarray(1, 33)),
    y: b64u(pubRaw.subarray(33, 65)),
    d: b64u(privRaw)
  };
  return crypto.createPrivateKey({ key: jwk, format: "jwk" });
}

/** Build RFC 8292 VAPID Authorization header value for a Push endpoint. */
export function buildVapidAuthHeader({ endpoint, publicKey, privateKey, subject = "mailto:sidekick@localhost", expSeconds = 43200 }) {
  const u = new URL(endpoint);
  const aud = `${u.protocol}//${u.host}`;
  const exp = Math.floor(Date.now() / 1000) + expSeconds;
  const header = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = b64u(JSON.stringify({ aud, exp, sub: subject }));
  const unsigned = `${header}.${claims}`;
  const keyObj = privateKeyFromVapid(publicKey, privateKey);
  const sig = crypto.sign("sha256", Buffer.from(unsigned), { key: keyObj, dsaEncoding: "ieee-p1363" });
  return `vapid t=${unsigned}.${b64u(sig)}, k=${publicKey}`;
}

/** Encrypt a UTF-8/JSON push payload with RFC 8291 (aes128gcm) content encoding. */
export function encryptWebPushPayload(subscription, payload) {
  const keys = subscription && subscription.keys;
  if (!keys || !keys.p256dh || !keys.auth) {
    throw new Error("Subscription must contain p256dh and auth keys");
  }
  const uaPublic = b64uDecode(keys.p256dh);
  const authSecret = b64uDecode(keys.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error("Invalid client P-256 public key");
  }
  if (authSecret.length !== 16) {
    throw new Error("Invalid client auth secret");
  }

  const salt = crypto.randomBytes(16);
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey(null, "uncompressed");
  const sharedSecret = ecdh.computeSecret(uaPublic);

  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0", "utf8"), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32));

  const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0", "utf8"), 16));
  const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0", "utf8"), 12));

  const plaintext = Buffer.isBuffer(payload)
    ? payload
    : Buffer.from(typeof payload === "string" ? payload : JSON.stringify(payload), "utf8");
  const padded = Buffer.concat([plaintext, Buffer.from([0x02])]);

  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(padded), cipher.final(), cipher.getAuthTag()]);

  const header = Buffer.alloc(21 + asPublic.length);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(asPublic.length, 20);
  asPublic.copy(header, 21);

  return Buffer.concat([header, encrypted]);
}

/** Encrypt and deliver a Web Push message using VAPID + fetch. */
export async function sendWebPush(subscription, payload, vapid, fetchImpl = fetch) {
  if (!vapid || !vapid.publicKey || !vapid.privateKey) {
    throw new Error("VAPID keys not configured");
  }
  const endpoint = subscription && subscription.endpoint;
  if (!endpoint || !/^https?:\/\//i.test(endpoint)) {
    throw new Error("Invalid push endpoint URL");
  }
  const body = encryptWebPushPayload(subscription, payload);
  const authorization = buildVapidAuthHeader({
    endpoint,
    publicKey: vapid.publicKey,
    privateKey: vapid.privateKey,
    subject: vapid.subject || "mailto:sidekick@localhost"
  });

  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "3600",
      Urgency: "normal"
    },
    body
  });
  return { ok: res.ok, status: res.status };
}
