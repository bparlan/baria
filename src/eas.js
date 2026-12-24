// The parts of the Ethereum Attestation Service (EAS) this site needs: https://docs.attest.org
const MASK = (1n << 64n) - 1n;
const rotl = (x, n) => (n ? ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK : x);

// Keccak-256, as Ethereum uses it. Browsers do not provide it.
export function keccak256(bytes) {
  const rate = 136;
  const padded = new Uint8Array(Math.ceil((bytes.length + 1) / rate) * rate);
  padded.set(bytes);
  padded[bytes.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const view = new DataView(padded.buffer);
  let a = Array(25).fill(0n);
  for (let offset = 0; offset < padded.length; offset += rate) {
    for (let i = 0; i < rate / 8; i++) a[i] ^= view.getBigUint64(offset + i * 8, true);
    let lfsr = 1;
    for (let round = 0; round < 24; round++) {
      const c = [0, 1, 2, 3, 4].map((x) => a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20]);
      a = a.map((v, i) => v ^ c[(i + 4) % 5] ^ rotl(c[(i + 1) % 5], 1));
      let [x, y] = [1, 0];
      let current = a[1];
      for (let t = 0; t < 24; t++) {
        [x, y] = [y, (2 * x + 3 * y) % 5];
        const next = a[x + 5 * y];
        a[x + 5 * y] = rotl(current, (((t + 1) * (t + 2)) / 2) % 64);
        current = next;
      }
      a = a.map((v, i) => v ^ (~a[((i + 1) % 5) + 5 * Math.floor(i / 5)] & MASK & a[((i + 2) % 5) + 5 * Math.floor(i / 5)]));
      for (let j = 0; j < 7; j++) {
        if (lfsr & 1) a[0] ^= 1n << BigInt((1 << j) - 1);
        lfsr = (lfsr << 1) ^ (lfsr & 0x80 ? 0x171 : 0);
      }
    }
  }
  return "0x" + a.slice(0, 4).map((v) => [...Array(8)].map((_, i) => ((v >> BigInt(8 * i)) & 0xffn).toString(16).padStart(2, "0")).join("")).join("");
}

const strip = (hex) => hex.replace(/^0x/, "").toLowerCase();
const word = (n, size = 64) => BigInt(n).toString(16).padStart(size, "0");
export const toHex = (bytes) => "0x" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (hex) => Uint8Array.from(strip(hex).match(/../g) ?? [], (h) => parseInt(h, 16));

// ABI encoding of a single string, the data of the "string statement" schema.
export function encodeString(text) {
  const bytes = new TextEncoder().encode(text);
  const body = strip(toHex(bytes));
  return "0x" + word(32) + word(bytes.length) + body.padEnd(Math.ceil(body.length / 64) * 64, "0");
}

export function offchainUid(m) {
  const packed =
    word(m.version, 4) + strip(toHex(new TextEncoder().encode(m.schema))) + strip(m.recipient) + "0".repeat(40) + word(m.time, 16) +
    word(m.expirationTime, 16) + word(m.revocable ? 1 : 0, 2) + strip(m.refUID) + strip(m.data) + strip(m.salt) + word(0, 8);
  return keccak256(fromHex(packed));
}

const field = (name, type) => ({ name, type });
export const TYPES = {
  Attest: [
    field("version", "uint16"), field("schema", "bytes32"), field("recipient", "address"), field("time", "uint64"), field("expirationTime", "uint64"),
    field("revocable", "bool"), field("refUID", "bytes32"), field("data", "bytes"), field("salt", "bytes32"),
  ],
};
const DOMAIN_TYPE = [field("name", "string"), field("version", "string"), field("chainId", "uint256"), field("verifyingContract", "address")];

export function supportRequest({ schema, recipient, statement, domain }, time, salt) {
  const message = {
    version: 2, schema, recipient, time: String(time), expirationTime: "0", revocable: true,
    refUID: "0x" + "0".repeat(64), data: encodeString(statement), salt,
  };
  return { domain, primaryType: "Attest", types: { EIP712Domain: DOMAIN_TYPE, ...TYPES }, message };
}

// The package easscan.org stores. Only ordinary 65-byte signatures fit this format.
export function signedPackage(request, signature, signer) {
  const hex = strip(signature);
  if (hex.length !== 130) throw new Error("unsupported-signature");
  const v = parseInt(hex.slice(128), 16);
  const { domain, primaryType, message } = request;
  return {
    sig: {
      version: 2, uid: offchainUid(message), domain: { ...domain, chainId: String(domain.chainId) }, primaryType, message, types: TYPES,
      signature: { v: v < 27 ? v + 27 : v, r: "0x" + hex.slice(0, 64), s: "0x" + hex.slice(64, 128) },
    },
    signer,
  };
}
