import { crc32, deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const MAX_PIXELS = 2_000_000;

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE((crc32(Buffer.concat([typeBuf, data])) >>> 0));
  return Buffer.concat([length, typeBuf, data, crc]);
}

export function encodeGrayPng({ width, height, pixels }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('Test barcode image is invalid');
  }
  if (width * height > MAX_PIXELS || pixels.length !== width * height) {
    throw new Error('Test barcode image is invalid');
  }
  const stride = width + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0;
    pixels.copy(raw, y * stride + 1, y * width, (y + 1) * width);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 0;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function decodeGrayPng(png) {
  if (!Buffer.isBuffer(png) || png.length < 8 || !png.subarray(0, 8).equals(SIGNATURE)) {
    throw new Error('Test barcode image is invalid');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let sawHeader = false;
  const idat = [];
  while (offset + 12 <= png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    const start = offset + 8;
    const end = start + length;
    if (end + 4 > png.length) throw new Error('Test barcode image is invalid');
    const data = png.subarray(start, end);
    offset = end + 4;
    if (type === 'IHDR') {
      if (data.length < 13) throw new Error('Test barcode image is invalid');
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 0 || data[10] !== 0 || data[11] !== 0 || data[12] !== 0) {
        throw new Error('Test barcode image is invalid');
      }
      sawHeader = true;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }
  if (!sawHeader || idat.length === 0 || width < 1 || height < 1 || width * height > MAX_PIXELS) {
    throw new Error('Test barcode image is invalid');
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width + 1;
  if (raw.length !== stride * height) throw new Error('Test barcode image is invalid');
  const pixels = Buffer.alloc(width * height);
  for (let y = 0; y < height; y += 1) {
    if (raw[y * stride] !== 0) throw new Error('Test barcode image is invalid');
    raw.copy(pixels, y * width, y * stride + 1, (y + 1) * stride);
  }
  return { width, height, pixels };
}
