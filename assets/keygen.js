/* =========================================================
   JEY STORE - keygen.js
   Engine pembuat & validasi key.
   Format: JEY-XXXX-XXXX-XXXX-XXXX
   Catatan: ini validasi sisi-client (offline). Untuk produksi
   sungguhan, pembuatan & aktivasi key harus di server.
   ========================================================= */

(function () {
  "use strict";

  // Alfabet tanpa karakter ambigu: tanpa I, O, 0, 1
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 karakter
  const PREFIX = "JEY";

  // Ganti string ini kalau mau, tapi key lama jadi tidak valid.
  const SECRET = "JEY-STORE-SIGNER-2026-KAKU";

  // Format v2: 1 paket + 5 waktu + 1 max device + 4 nonce = 11
  const PAYLOAD_LEN = 11;
  const CHECK_LEN = 5;
  const RAW_LEN = PAYLOAD_LEN + CHECK_LEN; // 16
  const CHECK_SPACE = 32 ** CHECK_LEN;

  // Max device 1 char: index 0..30 = 1..31 device, index 31 = unlimited.
  const UNLIMITED_IDX = 31;

  function encodeNum(n, len) {
    let out = "";
    for (let i = 0; i < len; i++) {
      out = ALPHABET[n % 32] + out;
      n = Math.floor(n / 32);
    }
    return out;
  }

  function decodeNum(s) {
    let n = 0;
    for (const ch of s) n = n * 32 + ALPHABET.indexOf(ch);
    return n;
  }

  function randomChars(len) {
    const bytes = new Uint8Array(len);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => ALPHABET[b % 32]).join("");
    }
    return Array.from({ length: len }, () => ALPHABET[Math.floor(Math.random() * 32)]).join("");
  }

  // FNV-1a 32-bit
  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function checkChars(payload) {
    return encodeNum(hash(payload + "|" + SECRET) % CHECK_SPACE, CHECK_LEN);
  }

  function format(raw) {
    return PREFIX + "-" + raw.match(/.{1,4}/g).join("-");
  }

  function normalize(key) {
    return String(key || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function generate(packageIndex, maxDevices = 1) {
    const pkg = ALPHABET[packageIndex % 32];
    const days = Math.floor(Date.now() / 86400000) % 32 ** 5;
    const time = encodeNum(days, 5);
    const n = parseInt(maxDevices, 10) || 1;
    const devIdx = n > 31 ? UNLIMITED_IDX : Math.max(0, Math.min(30, n - 1));
    const dev = ALPHABET[devIdx];
    const nonce = randomChars(4);
    const payload = pkg + time + dev + nonce;
    return format(payload + checkChars(payload));
  }

  function parse(key) {
    let raw = normalize(key);
    if (raw.length === PREFIX.length + RAW_LEN && raw.startsWith(PREFIX)) {
      raw = raw.slice(PREFIX.length);
    }

    if (raw.length !== RAW_LEN) {
      return { valid: false, reason: "Format key tidak sesuai (harus 16 karakter)." };
    }
    if ([...raw].some((ch) => !ALPHABET.includes(ch))) {
      return { valid: false, reason: "Key mengandung karakter yang tidak valid." };
    }

    const payload = raw.slice(0, PAYLOAD_LEN);
    const check = raw.slice(PAYLOAD_LEN);

    if (checkChars(payload) !== check) {
      return { valid: false, reason: "Key tidak valid atau sudah diubah." };
    }

    const devIdx = ALPHABET.indexOf(payload[6]);
    const unlimitedDevice = devIdx === UNLIMITED_IDX;
    return {
      valid: true,
      packageIndex: ALPHABET.indexOf(payload[0]),
      maxDevices: unlimitedDevice ? null : devIdx + 1,
      unlimitedDevice,
      nonce: payload.slice(7),
      createdAt: decodeNum(payload.slice(1, 6)) * 86400000,
      raw,
      formatted: format(raw),
    };
  }

  window.JeyKeys = { generate, parse, normalize, format };
})();
