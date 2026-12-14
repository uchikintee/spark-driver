/* Exit pass barcodes come from BWIPP, the barcode writer used by bwip-js. */
(() => {
  'use strict';
  function clean(text) {
    return String(text ?? '').replace(/[^\x20-\x7E]/g, ' ').trim().slice(0, 48) || 'EXIT';
  }
  function svg(text) {
    const writer = window.bwipjs;
    if (!writer?.toSVG) return '';
    const markup = writer.toSVG({
      bcid: 'code128',
      text: clean(text),
      scale: 3,
      height: 16,
      includetext: false,
      paddingwidth: 16,
      paddingheight: 8,
      backgroundcolor: 'FFFFFF'
    });
    return markup.replace('<svg ', '<svg role="img" aria-hidden="true" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid meet" ');
  }
  function qr(text) {
    const writer = window.bwipjs;
    if (!writer?.toSVG) return '';
    const markup = writer.toSVG({
      bcid: 'qrcode',
      text: clean(text),
      scale: 4,
      padding: 2,
      eclevel: 'H',
      backgroundcolor: 'FFFFFF'
    });
    return markup.replace('<path ', '<path fill-rule="evenodd" ').replace('<svg ', '<svg role="img" aria-hidden="true" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid meet" ');
  }
  window.PassCode = { svg, qr, version: '3.1.0', writer: 'bwip-js 4.8.0' };
})();
