/* Shopping offers. The store name comes from the location the driver picks. */
(function () {
  const products = {
    ipad: { name: 'iPad Pro', size: '11-inch · M5 · Wi-Fi 256GB', price: 116900, code: '195950395419', image: '/products/ipad-pro.jpg', aisle: '14' },
    airpods: { name: 'Apple AirPods Pro 3', size: 'Active Noise Cancellation · USB-C', price: 24900, code: '194253882111', image: '/products/airpods-pro.jpg', aisle: 'Electronics' },
    ps5: { name: 'PlayStation 5', size: 'Disc Edition · 825GB', price: 49900, code: '711719556169', image: '/products/ps5.jpg', aisle: 'Electronics' },
    ps5slim: { name: 'PlayStation 5 Slim', size: 'Disc Edition · 1TB', price: 49900, code: '711719573364', image: '/products/ps5-pro.jpg', aisle: 'Electronics' },
    dualsense: { name: 'DualSense Wireless Controller', size: 'White', price: 7499, code: '711719574293', image: '/products/dualsense.jpg', aisle: 'Electronics' },
    switch2: { name: 'Nintendo Switch 2', size: 'Console System', price: 44900, code: '045496885816', image: '/products/switch2.jpg', aisle: 'Electronics' },
    switchBundle: { name: 'Nintendo Switch 2 Bundle', size: 'Mario Kart World', price: 49900, code: '045496886707', image: '/products/switch2-bundle.jpg', aisle: 'Electronics' }
  };
  const customers = ['Katie M.', 'Jordan P.', 'Riley S.', 'Casey L.', 'Morgan T.', 'Avery K.', 'Quinn D.', 'Parker N.', 'Reese C.', 'Drew H.', 'Sam W.', 'Taylor B.', 'Jamie R.', 'Alex N.', 'Chris P.', 'Dana F.', 'Lee M.', 'Robin K.', 'Shawn T.', 'Blake C.'];
  const sets = [
    ['ipad', 'airpods'], ['ipad', 'airpods'], ['ipad', 'airpods'], ['ipad', 'airpods'], ['ipad', 'airpods'], ['ipad', 'airpods'], ['ipad', 'airpods'],
    ['ps5', 'dualsense'], ['ps5', 'dualsense'], ['ps5slim', 'dualsense'], ['ps5', 'dualsense'], ['ps5slim', 'dualsense'], ['ps5', 'dualsense'], ['ps5', 'dualsense'],
    ['switch2', 'switchBundle'], ['switch2', 'switchBundle'], ['switch2'], ['switchBundle'], ['switch2', 'switchBundle'], ['switch2']
  ];
  window.SparkOffers = sets.map((keys, index) => {
    const id = 'SC-' + String(71001 + index);
    const orderLines = keys.map((key, line) => {
      const product = products[key];
      return {
        id: id + '-' + (line + 1),
        name: product.name,
        size: product.size,
        qty: 2,
        price: product.price,
        code: product.code,
        requestedBarcode: product.code,
        barcodeMatch: 'verified',
        aisle: product.aisle,
        image: product.image,
        requiresSerial: false
      };
    });
    return {
      id,
      ticket: String(782214400 + index),
      type: 'shopping',
      sparkOffer: true,
      base: 4200 + index * 180,
      tip: 1200 + (index % 5) * 200,
      incentive: index % 3 === 0 ? 400 : 0,
      eligible: index % 3 === 0 ? 'Eligible for multi-trip incentive' : '',
      justForYou: index < 3,
      timerSeconds: 45,
      tags: ['Shopping'],
      miles: Number((4.2 + index * 0.7).toFixed(1)),
      mins: 24 + index,
      drops: 1,
      items: orderLines.reduce((sum, line) => sum + line.qty, 0),
      store: '',
      zone: '',
      time: 'ASAP',
      tag: 'Shopping',
      customers: [customers[index]],
      orderLines
    };
  });
})();
