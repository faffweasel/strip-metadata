import { describe, expect, it } from 'vitest';
import { stripGif } from './strip-gif';

// Builds a minimal GIF89a with a single 1x1 pixel image
function buildGif89a(extensions: Uint8Array[] = []): Uint8Array {
  const parts: Uint8Array[] = [];

  // Header: GIF89a
  parts.push(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]));

  // Logical Screen Descriptor: 1x1, no GCT
  parts.push(
    new Uint8Array([
      0x01,
      0x00, // width = 1
      0x01,
      0x00, // height = 1
      0x00, // packed: no GCT
      0x00, // bg color index
      0x00, // pixel aspect ratio
    ])
  );

  // Extensions
  for (const ext of extensions) parts.push(ext);

  // Image Descriptor: 1x1, no LCT
  parts.push(
    new Uint8Array([
      0x2c, // image separator
      0x00,
      0x00, // left
      0x00,
      0x00, // top
      0x01,
      0x00, // width = 1
      0x01,
      0x00, // height = 1
      0x00, // packed: no LCT
    ])
  );

  // Minimal LZW image data
  parts.push(
    new Uint8Array([
      0x02, // LZW minimum code size
      0x02, // sub-block size = 2
      0x4c,
      0x01, // 2 bytes of LZW data
      0x00, // sub-block terminator
    ])
  );

  // Trailer
  parts.push(new Uint8Array([0x3b]));

  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function commentExtension(text: string): Uint8Array {
  const data = new TextEncoder().encode(text);
  // 0x21 0xFE <sub-block-size> <data> 0x00
  const out = new Uint8Array(3 + data.length + 1);
  out[0] = 0x21; // extension introducer
  out[1] = 0xfe; // comment label
  out[2] = data.length; // sub-block size
  out.set(data, 3);
  out[3 + data.length] = 0x00; // terminator
  return out;
}

function appExtension(identifier: string): Uint8Array {
  // 0x21 0xFF 0x0B <11-byte identifier> <sub-block data> 0x00
  const out = new Uint8Array(2 + 1 + 11 + 1 + 2 + 1);
  out[0] = 0x21;
  out[1] = 0xff;
  out[2] = 0x0b; // block size = 11
  for (let i = 0; i < 11; i++) out[3 + i] = identifier.charCodeAt(i);
  out[14] = 0x02; // sub-block size = 2
  out[15] = 0x00;
  out[16] = 0x00; // data
  out[17] = 0x00; // terminator
  return out;
}

describe('stripGif', () => {
  it('passes through a GIF87a unchanged', () => {
    // GIF87a header + minimal LSD + image + trailer
    const gif87a = new Uint8Array([
      0x47,
      0x49,
      0x46,
      0x38,
      0x37,
      0x61, // GIF87a
      0x01,
      0x00,
      0x01,
      0x00,
      0x00,
      0x00,
      0x00, // LSD
      0x2c,
      0x00,
      0x00,
      0x00,
      0x00,
      0x01,
      0x00,
      0x01,
      0x00,
      0x00, // image descriptor
      0x02,
      0x02,
      0x4c,
      0x01,
      0x00, // LZW data
      0x3b, // trailer
    ]);
    const result = stripGif(gif87a.buffer);
    expect(result).toEqual(gif87a);
  });

  it('strips comment extensions', () => {
    const comment = commentExtension('test comment');
    const gif = buildGif89a([comment]);
    const clean = buildGif89a();
    const result = stripGif(gif.buffer);
    expect(result).toEqual(clean);
  });

  it('preserves NETSCAPE2.0 loop extension', () => {
    const netscape = appExtension('NETSCAPE2.0');
    const gif = buildGif89a([netscape]);
    const result = stripGif(gif.buffer);
    expect(result).toEqual(gif);
  });

  it('strips XMP application extension', () => {
    const xmp = appExtension('XMP DataXMP');
    const gif = buildGif89a([xmp]);
    const clean = buildGif89a();
    const result = stripGif(gif.buffer);
    expect(result).toEqual(clean);
  });

  it('throws on invalid input', () => {
    expect(() => stripGif(new ArrayBuffer(2))).toThrow('Not a valid GIF');
  });
});
