import { describe, expect, it } from 'vitest';
import { stripWebp } from './strip-webp';

function writeU32LE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >>> 8) & 0xff;
  buf[offset + 2] = (value >>> 16) & 0xff;
  buf[offset + 3] = (value >>> 24) & 0xff;
}

function webpChunk(type: string, data: Uint8Array): Uint8Array {
  const paddedLen = data.length + (data.length % 2);
  const out = new Uint8Array(8 + paddedLen);
  for (let i = 0; i < 4; i++) out[i] = type.charCodeAt(i);
  writeU32LE(out, 4, data.length);
  out.set(data, 8);
  return out;
}

function buildWebp(...chunks: Uint8Array[]): Uint8Array {
  const chunkSize = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(12 + chunkSize);
  // RIFF header
  out[0] = 0x52;
  out[1] = 0x49;
  out[2] = 0x46;
  out[3] = 0x46;
  writeU32LE(out, 4, 4 + chunkSize); // file size - 8
  // WEBP
  out[8] = 0x57;
  out[9] = 0x45;
  out[10] = 0x42;
  out[11] = 0x50;
  let pos = 12;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

describe('stripWebp', () => {
  it('passes through a WebP with no metadata', () => {
    const vp8 = webpChunk('VP8 ', new Uint8Array(10));
    const webp = buildWebp(vp8);
    const result = stripWebp(webp.buffer);
    expect(result).toEqual(webp);
  });

  it('strips EXIF chunks', () => {
    const vp8 = webpChunk('VP8 ', new Uint8Array(10));
    const exif = webpChunk('EXIF', new Uint8Array(20));
    const webp = buildWebp(vp8, exif);
    const result = stripWebp(webp.buffer);
    // Result should have updated RIFF size and no EXIF chunk
    expect(result.length).toBe(webp.length - exif.length);
  });

  it('strips XMP chunks', () => {
    const vp8 = webpChunk('VP8 ', new Uint8Array(10));
    const xmp = webpChunk('XMP ', new Uint8Array(30));
    const webp = buildWebp(vp8, xmp);
    const result = stripWebp(webp.buffer);
    expect(result.length).toBe(webp.length - xmp.length);
  });

  it('clears EXIF and XMP flags in VP8X chunk', () => {
    // VP8X chunk with EXIF (bit 3) and XMP (bit 2) flags set
    const vp8xData = new Uint8Array(10);
    vp8xData[0] = 0x0c; // bits 3 and 2 set
    const vp8x = webpChunk('VP8X', vp8xData);
    const vp8 = webpChunk('VP8 ', new Uint8Array(10));
    const exif = webpChunk('EXIF', new Uint8Array(20));
    const webp = buildWebp(vp8x, vp8, exif);
    const result = stripWebp(webp.buffer);
    // VP8X data starts at byte 20 (12 RIFF header + 8 chunk header)
    expect(result[20] & 0x0c).toBe(0);
  });

  it('throws on invalid input', () => {
    expect(() => stripWebp(new ArrayBuffer(8))).toThrow('Not a valid WebP');
  });
});
