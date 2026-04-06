import { describe, expect, it } from 'vitest';
import { detectFormat } from './detect-format';

describe('detectFormat', () => {
  it('returns null for buffers shorter than 12 bytes', () => {
    expect(detectFormat(new ArrayBuffer(4))).toBeNull();
  });

  it('detects JPEG (FF D8 FF)', () => {
    const buf = new Uint8Array(12);
    buf[0] = 0xff;
    buf[1] = 0xd8;
    buf[2] = 0xff;
    expect(detectFormat(buf.buffer)).toBe('jpeg');
  });

  it('detects PNG (89 50 4E 47 0D 0A 1A 0A)', () => {
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const buf = new Uint8Array(12);
    for (let i = 0; i < sig.length; i++) buf[i] = sig[i];
    expect(detectFormat(buf.buffer)).toBe('png');
  });

  it('detects WebP (RIFF....WEBP)', () => {
    const buf = new Uint8Array(12);
    const riff = [0x52, 0x49, 0x46, 0x46];
    const webp = [0x57, 0x45, 0x42, 0x50];
    for (let i = 0; i < 4; i++) buf[i] = riff[i];
    for (let i = 0; i < 4; i++) buf[8 + i] = webp[i];
    expect(detectFormat(buf.buffer)).toBe('webp');
  });

  it('detects GIF87a', () => {
    const buf = new Uint8Array(12);
    const gif = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61];
    for (let i = 0; i < gif.length; i++) buf[i] = gif[i];
    expect(detectFormat(buf.buffer)).toBe('gif');
  });

  it('detects GIF89a', () => {
    const buf = new Uint8Array(12);
    const gif = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];
    for (let i = 0; i < gif.length; i++) buf[i] = gif[i];
    expect(detectFormat(buf.buffer)).toBe('gif');
  });

  it('detects HEIC (ftyp heic)', () => {
    const buf = new Uint8Array(12);
    // size = 12
    buf[0] = 0x00;
    buf[1] = 0x00;
    buf[2] = 0x00;
    buf[3] = 0x0c;
    // ftyp
    buf[4] = 0x66;
    buf[5] = 0x74;
    buf[6] = 0x79;
    buf[7] = 0x70;
    // heic
    buf[8] = 0x68;
    buf[9] = 0x65;
    buf[10] = 0x69;
    buf[11] = 0x63;
    expect(detectFormat(buf.buffer)).toBe('heic');
  });

  it('detects AVIF (ftyp avif)', () => {
    const buf = new Uint8Array(12);
    buf[0] = 0x00;
    buf[1] = 0x00;
    buf[2] = 0x00;
    buf[3] = 0x0c;
    buf[4] = 0x66;
    buf[5] = 0x74;
    buf[6] = 0x79;
    buf[7] = 0x70;
    // avif
    buf[8] = 0x61;
    buf[9] = 0x76;
    buf[10] = 0x69;
    buf[11] = 0x66;
    expect(detectFormat(buf.buffer)).toBe('avif');
  });

  it('detects MP4 (ftyp isom)', () => {
    const buf = new Uint8Array(12);
    buf[0] = 0x00;
    buf[1] = 0x00;
    buf[2] = 0x00;
    buf[3] = 0x0c;
    buf[4] = 0x66;
    buf[5] = 0x74;
    buf[6] = 0x79;
    buf[7] = 0x70;
    // isom
    buf[8] = 0x69;
    buf[9] = 0x73;
    buf[10] = 0x6f;
    buf[11] = 0x6d;
    expect(detectFormat(buf.buffer)).toBe('mp4');
  });

  it('detects MOV (ftyp qt  )', () => {
    const buf = new Uint8Array(12);
    buf[0] = 0x00;
    buf[1] = 0x00;
    buf[2] = 0x00;
    buf[3] = 0x0c;
    buf[4] = 0x66;
    buf[5] = 0x74;
    buf[6] = 0x79;
    buf[7] = 0x70;
    // "qt  "
    buf[8] = 0x71;
    buf[9] = 0x74;
    buf[10] = 0x20;
    buf[11] = 0x20;
    expect(detectFormat(buf.buffer)).toBe('mov');
  });

  it('returns null for unknown format', () => {
    const buf = new Uint8Array(12);
    buf.fill(0x42);
    expect(detectFormat(buf.buffer)).toBeNull();
  });
});
