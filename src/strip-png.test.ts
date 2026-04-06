import { describe, expect, it } from 'vitest';
import { stripPng } from './strip-png';

const PNG_SIG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function writeU32BE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >>> 24) & 0xff;
  buf[offset + 1] = (value >>> 16) & 0xff;
  buf[offset + 2] = (value >>> 8) & 0xff;
  buf[offset + 3] = value & 0xff;
}

// Builds a PNG chunk: length(4) + type(4) + data + crc(4)
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  writeU32BE(out, 0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  // CRC: just zeros for test purposes (stripPng doesn't validate CRC)
  return out;
}

function buildPng(...chunks: Uint8Array[]): Uint8Array {
  const total = PNG_SIG.length + chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  out.set(PNG_SIG);
  let pos = PNG_SIG.length;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

describe('stripPng', () => {
  it('passes through a minimal PNG with no metadata', () => {
    const ihdr = chunk('IHDR', new Uint8Array(13));
    const idat = chunk('IDAT', new Uint8Array(10));
    const iend = chunk('IEND', new Uint8Array(0));
    const png = buildPng(ihdr, idat, iend);
    const result = stripPng(png.buffer);
    expect(result).toEqual(png);
  });

  it('strips tEXt chunks', () => {
    const ihdr = chunk('IHDR', new Uint8Array(13));
    const text = chunk('tEXt', new Uint8Array([0x41, 0x00, 0x42])); // "A\0B"
    const iend = chunk('IEND', new Uint8Array(0));
    const png = buildPng(ihdr, text, iend);
    const expected = buildPng(ihdr, iend);
    const result = stripPng(png.buffer);
    expect(result).toEqual(expected);
  });

  it('strips eXIf chunks', () => {
    const ihdr = chunk('IHDR', new Uint8Array(13));
    const exif = chunk('eXIf', new Uint8Array(20));
    const iend = chunk('IEND', new Uint8Array(0));
    const png = buildPng(ihdr, exif, iend);
    const expected = buildPng(ihdr, iend);
    const result = stripPng(png.buffer);
    expect(result).toEqual(expected);
  });

  it('preserves IHDR, IDAT, PLTE, and IEND', () => {
    const ihdr = chunk('IHDR', new Uint8Array(13));
    const plte = chunk('PLTE', new Uint8Array(12));
    const idat = chunk('IDAT', new Uint8Array(10));
    const iend = chunk('IEND', new Uint8Array(0));
    const png = buildPng(ihdr, plte, idat, iend);
    const result = stripPng(png.buffer);
    expect(result).toEqual(png);
  });

  it('throws on invalid input', () => {
    expect(() => stripPng(new ArrayBuffer(4))).toThrow('Not a valid PNG');
  });
});
