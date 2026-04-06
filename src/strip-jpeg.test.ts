import { describe, expect, it } from 'vitest';
import { stripJpeg } from './strip-jpeg';

// Builds a minimal JPEG: SOI + segments + EOI
function buildJpeg(...segments: Uint8Array[]): Uint8Array {
  const parts: Uint8Array[] = [new Uint8Array([0xff, 0xd8])]; // SOI
  parts.push(...segments);
  parts.push(new Uint8Array([0xff, 0xd9])); // EOI
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

// Builds a JPEG marker segment: FF <marker> <length-high> <length-low> <payload>
function marker(m: number, payload: Uint8Array): Uint8Array {
  const len = payload.length + 2; // length field includes itself
  const out = new Uint8Array(4 + payload.length);
  out[0] = 0xff;
  out[1] = m;
  out[2] = (len >> 8) & 0xff;
  out[3] = len & 0xff;
  out.set(payload, 4);
  return out;
}

describe('stripJpeg', () => {
  it('passes through a minimal JPEG with no metadata', () => {
    const jpeg = buildJpeg();
    const result = stripJpeg(jpeg.buffer);
    expect(result).toEqual(jpeg);
  });

  it('strips APP1 (EXIF) markers', () => {
    const exifPayload = new Uint8Array([0x45, 0x78, 0x69, 0x66]); // "Exif"
    const app1 = marker(0xe1, exifPayload);
    const jpeg = buildJpeg(app1);
    const result = stripJpeg(jpeg.buffer);
    // Result should be SOI + EOI only
    expect(result).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  });

  it('strips comment (COM) markers', () => {
    const comment = marker(0xfe, new Uint8Array([0x48, 0x69])); // "Hi"
    const jpeg = buildJpeg(comment);
    const result = stripJpeg(jpeg.buffer);
    expect(result).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  });

  it('preserves DQT and other non-metadata markers', () => {
    const dqt = marker(0xdb, new Uint8Array(64)); // DQT
    const jpeg = buildJpeg(dqt);
    const result = stripJpeg(jpeg.buffer);
    expect(result.length).toBe(jpeg.length);
  });

  it('preserves APP2 ICC profile segments', () => {
    // "ICC_PROFILE\0" identifier
    const iccId = new Uint8Array([
      0x49, 0x43, 0x43, 0x5f, 0x50, 0x52, 0x4f, 0x46, 0x49, 0x4c, 0x45, 0x00,
    ]);
    const payload = new Uint8Array(iccId.length + 4);
    payload.set(iccId);
    const app2 = marker(0xe2, payload);
    const jpeg = buildJpeg(app2);
    const result = stripJpeg(jpeg.buffer);
    expect(result.length).toBe(jpeg.length);
  });

  it('strips APP2 non-ICC segments (e.g. MPF)', () => {
    const payload = new Uint8Array([0x4d, 0x50, 0x46, 0x00]); // "MPF\0"
    const app2 = marker(0xe2, payload);
    const jpeg = buildJpeg(app2);
    const result = stripJpeg(jpeg.buffer);
    expect(result).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  });

  it('throws on invalid input', () => {
    expect(() => stripJpeg(new ArrayBuffer(2))).toThrow('Not a valid JPEG');
  });
});
