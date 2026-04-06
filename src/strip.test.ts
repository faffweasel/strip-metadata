import { describe, expect, it } from 'vitest';
import { detectFormat } from './detect-format';
import { stripMetadata } from './strip';

describe('stripMetadata', () => {
  it('throws on unsupported format', () => {
    const buf = new ArrayBuffer(64);
    expect(() => stripMetadata(buf)).toThrow('Unsupported format');
  });

  it('returns correct StripResult shape for a JPEG', () => {
    // Minimal JPEG: SOI + EOI
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9, ...new Array(8).fill(0)]);
    const result = stripMetadata(jpeg.buffer);
    expect(result.format).toBe('jpeg');
    expect(result.originalSize).toBe(jpeg.buffer.byteLength);
    expect(result.strippedSize).toBeLessThanOrEqual(result.originalSize);
    expect(result.data).toBeInstanceOf(Uint8Array);
  });

  it('dispatches PNG to the PNG stripper', () => {
    // Minimal PNG: signature + IHDR + IEND (with fake CRC)
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    // IHDR: length=13, type=IHDR, 13 bytes data, 4 bytes CRC
    const ihdr = [
      0x00,
      0x00,
      0x00,
      0x0d, // length
      0x49,
      0x48,
      0x44,
      0x52, // IHDR
      ...new Array(13).fill(0), // data
      0x00,
      0x00,
      0x00,
      0x00, // CRC
    ];
    // IEND: length=0, type=IEND, 4 bytes CRC
    const iend = [0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0x00, 0x00, 0x00, 0x00];
    const png = new Uint8Array([...sig, ...ihdr, ...iend]);

    expect(detectFormat(png.buffer)).toBe('png');
    const result = stripMetadata(png.buffer);
    expect(result.format).toBe('png');
    expect(result.data).toBeInstanceOf(Uint8Array);
  });
});
