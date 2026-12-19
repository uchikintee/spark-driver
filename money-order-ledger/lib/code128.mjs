import { decodeGrayPng, encodeGrayPng } from './gray-png.mjs';

const MODULE_PX = 2;
const QUIET_MODULES = 10;
const BAR_HEIGHT = 200;
const START_B = 104;
const STOP = 106;

// Bar/space widths for Code 128 values 0 through 106. Each symbol is 11 modules.
const WIDTHS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '233111',
];

function patternBits(value) {
  const widths = WIDTHS[value];
  let bits = '';
  for (let i = 0; i < widths.length; i += 1) {
    bits += (i % 2 === 0 ? '1' : '0').repeat(Number(widths[i]));
  }
  return bits;
}

const BY_BITS = new Map();
for (let value = 0; value < WIDTHS.length; value += 1) {
  const widths = WIDTHS[value];
  if (!/^[1-4]{6}$/.test(widths)) throw new Error('code128 table');
  let modules = 0;
  for (const digit of widths) modules += Number(digit);
  if (modules !== 11) throw new Error('code128 table');
  BY_BITS.set(patternBits(value), value);
}
if (WIDTHS.length !== 107 || BY_BITS.size !== 107) throw new Error('code128 table');

export function code128Checksum(start, dataValues) {
  let sum = start;
  for (let i = 0; i < dataValues.length; i += 1) sum += dataValues[i] * (i + 1);
  return sum % 103;
}

export function code128Bits(text) {
  if (typeof text !== 'string' || text.length < 1 || text.length > 160) {
    throw new Error('Test barcode payload is invalid');
  }
  const dataValues = [];
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code < 32 || code > 126) throw new Error('Test barcode payload is invalid');
    dataValues.push(code - 32);
  }
  const values = [START_B, ...dataValues, code128Checksum(START_B, dataValues), STOP];
  let bits = '';
  for (const value of values) {
    bits += value === STOP ? `${patternBits(STOP)}11` : patternBits(value);
  }
  return bits;
}

function bitsToPixels(bits) {
  const quietPx = QUIET_MODULES * MODULE_PX;
  const width = quietPx * 2 + bits.length * MODULE_PX;
  const pixels = Buffer.alloc(width * BAR_HEIGHT, 255);
  const row = Buffer.alloc(width, 255);
  for (let i = 0; i < bits.length; i += 1) {
    if (bits[i] !== '1') continue;
    row.fill(0, quietPx + i * MODULE_PX, quietPx + (i + 1) * MODULE_PX);
  }
  for (let y = 0; y < BAR_HEIGHT; y += 1) row.copy(pixels, y * width);
  return { width, height: BAR_HEIGHT, pixels };
}

function rowRuns(row) {
  const runs = [];
  let bit = row[0] < 128 ? 1 : 0;
  let length = 0;
  for (const pixel of row) {
    const next = pixel < 128 ? 1 : 0;
    if (next === bit) {
      length += 1;
    } else {
      runs.push({ bit, length });
      bit = next;
      length = 1;
    }
  }
  if (length > 0) runs.push({ bit, length });
  return runs;
}

function bitsFromWidths(widths) {
  let bits = '';
  for (let i = 0; i < widths.length; i += 1) {
    bits += (i % 2 === 0 ? '1' : '0').repeat(widths[i]);
  }
  return bits;
}

function valuesFromRuns(runs) {
  let index = runs.length > 0 && runs[0].bit === 0 ? 1 : 0;
  const values = [];
  while (index < runs.length) {
    if (runs[index].bit !== 1) break;
    if (index + 6 > runs.length) throw new Error('Test barcode did not read back');
    const six = runs.slice(index, index + 6);
    const total = six.reduce((sum, run) => sum + run.length, 0);
    const unit = total / 11;
    const widths = six.map((run) => Math.round(run.length / unit));
    if (widths.reduce((sum, width) => sum + width, 0) !== 11) {
      throw new Error('Test barcode did not read back');
    }
    const value = BY_BITS.get(bitsFromWidths(widths));
    if (value == null) throw new Error('Test barcode did not read back');
    values.push(value);
    index += 6;
    if (value === STOP) {
      const bar = runs[index];
      if (!bar || bar.bit !== 1 || Math.round(bar.length / unit) !== 2) {
        throw new Error('Test barcode did not read back');
      }
      break;
    }
  }
  return values;
}

export function decodeCode128Text(pixels, width, height) {
  if (height < 3 || width < 11) throw new Error('Test barcode did not read back');
  const mid = Math.floor(height / 2);
  const row = pixels.subarray(mid * width, (mid + 1) * width);
  const above = pixels.subarray((mid - 1) * width, mid * width);
  if (!row.equals(above)) throw new Error('Test barcode did not read back');
  const values = valuesFromRuns(rowRuns(row));
  if (values.length < 3 || values[0] !== START_B || values[values.length - 1] !== STOP) {
    throw new Error('Test barcode did not read back');
  }
  const data = values.slice(1, -2);
  const checksum = values[values.length - 2];
  if (code128Checksum(START_B, data) !== checksum) throw new Error('Test barcode did not read back');
  let text = '';
  for (const value of data) {
    if (value > 94) throw new Error('Test barcode did not read back');
    text += String.fromCharCode(value + 32);
  }
  return text;
}

export function encodeCode128Png(text) {
  return encodeGrayPng(bitsToPixels(code128Bits(text)));
}

export function decodeCode128Png(png) {
  const image = decodeGrayPng(png);
  return decodeCode128Text(image.pixels, image.width, image.height);
}
