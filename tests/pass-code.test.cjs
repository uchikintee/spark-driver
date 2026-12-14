const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');
const { join } = require('node:path');

const passContext = { window: {}, self: {}, atob, btoa, TextEncoder, console };
passContext.window = passContext;
passContext.self = passContext;
vm.createContext(passContext);
vm.runInContext(fs.readFileSync(join(__dirname, '../public/assets/bwip-js-min.js'), 'utf8'), passContext);
vm.runInContext(fs.readFileSync(join(__dirname, '../public/assets/pass-code.js'), 'utf8'), passContext);
const pass = passContext.window.PassCode;
const exportsObject = {};
const context = { exports: exportsObject, module: { exports: exportsObject }, window: {}, console };
context.window = context;
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(join(__dirname, '../public/assets/zxing-browser.min.js'), 'utf8'), context);
const zxing = exportsObject;

function canvasForSvg(svg) {
  const view = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const width = Math.round(Number(view[1]));
  const height = Math.round(Number(view[2]));
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255);
  const paint = (x, y, w, h) => {
    const x0 = Math.max(0, Math.floor(x));
    const x1 = Math.min(width, Math.ceil(x + w));
    const y0 = Math.max(0, Math.floor(y));
    const y1 = Math.min(height, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const i = (yy * width + xx) * 4;
      data[i] = data[i + 1] = data[i + 2] = 0;
      data[i + 3] = 255;
    }
  };
  for (const match of svg.matchAll(/<path stroke="#000000" stroke-width="([\d.]+)" d="([^"]+)"/g)) {
    const stroke = Number(match[1]);
    for (const piece of match[2].split('M').filter(Boolean)) {
      const nums = piece.match(/[\d.]+/g).map(Number);
      const top = Math.min(nums[1], nums[3]);
      paint(nums[0] - stroke / 2, top, stroke, Math.abs(nums[3] - nums[1]));
    }
  }
  return { width, height, getContext: () => ({ getImageData: () => ({ data, width, height }) }) };
}

function read(text) {
  const reader = new zxing.BrowserMultiFormatReader();
  return reader.decodeFromCanvas(canvasForSvg(pass.svg(text))).getText();
}

function canvasForQr(svg) {
  const view = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const width = Math.round(Number(view[1]));
  const height = Math.round(Number(view[2]));
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255);
  const d = svg.match(/<path[^>]* d="([^"]+)"/)[1];
  const tokens = d.match(/[MLZ]|-?\d*\.?\d+/g);
  const edges = [];
  let cx = 0, cy = 0, sx = 0, sy = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token !== 'M' && token !== 'L' && token !== 'Z') continue;
    if (token === 'Z') {
      if (cx === sx && cy !== sy) edges.push({ x: cx, y0: Math.min(cy, sy), y1: Math.max(cy, sy) });
      cx = sx;
      cy = sy;
      continue;
    }
    const nx = Number(tokens[++i]), ny = Number(tokens[++i]);
    if (token === 'L' && nx === cx && ny !== cy) edges.push({ x: nx, y0: Math.min(cy, ny), y1: Math.max(cy, ny) });
    if (token === 'M') { sx = nx; sy = ny; }
    cx = nx;
    cy = ny;
  }
  for (let y = 0; y < height; y++) {
    const mid = y + 0.5;
    const hits = edges.filter(edge => edge.y0 < mid && edge.y1 > mid).map(edge => edge.x).sort((a, b) => a - b);
    for (let k = 0; k + 1 < hits.length; k += 2) {
      const x0 = Math.max(0, Math.floor(hits[k]));
      const x1 = Math.min(width, Math.ceil(hits[k + 1]));
      for (let x = x0; x < x1; x++) {
        const i = (y * width + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 0;
        data[i + 3] = 255;
      }
    }
  }
  return { width, height, getContext: () => ({ getImageData: () => ({ data, width, height }) }) };
}

function readQr(text) {
  const reader = new zxing.BrowserMultiFormatReader();
  return reader.decodeFromCanvas(canvasForQr(pass.qr(text))).getText();
}

test('exit pass barcode scans back to the order text', () => {
  assert.equal(pass.writer, 'bwip-js 4.8.0');
  const samples = [
    '1 $1169.00 DK-S-MXLG531U-IQPF',
    '6 $23.75 DK-T-11111111-2222',
    'HI',
    '1 Not recorded DK-S-ORDER'
  ];
  for (const text of samples) {
    assert.equal(read(text), text);
    assert.equal(readQr(text), text);
  }
});
