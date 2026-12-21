/* Driver 3 home offers from the December 20 stock list. Other accounts keep SparkOffers. */
(function () {
  const products = {
    blue: { name: 'Blue iPad', size: 'iPad Air 11-inch · M4 · Wi-Fi 128GB · Blue', price: 74900, code: '195950823806', image: '/products/ipad-pro.jpg', aisle: 'Electronics' },
    black: { name: 'Black iPad', size: 'iPad Pro 11-inch · M5 · Wi-Fi 256GB · Space Black', price: 116900, code: '195950395419', image: '/products/ipad-pro.jpg', aisle: '14' },
    black13: { name: 'Black iPad 13in', size: 'iPad Pro 13-inch · M5 · Wi-Fi 256GB · Space Black', price: 149900, code: '195950398090', image: '/products/ipad-pro.jpg', aisle: 'Electronics' },
    blue13: { name: 'Blue iPad 13in', size: 'iPad Air 13-inch · M4 · Wi-Fi 128GB · Blue', price: 79900, code: '195950798043', image: '/products/ipad-pro.jpg', aisle: 'Electronics' },
    switch2: { name: 'Nintendo Switch 2', size: 'Console System', price: 44900, code: '045496885816', image: '/products/switch2.jpg', aisle: 'Electronics' },
    quest: { name: 'Meta Quest', size: 'Quest 3 · 128GB', price: 70999, code: '815820024033', image: '/products/quest3.jpg', aisle: 'Electronics' }
  };
  const stores = [
    { storeId: '3180', name: 'South Gate Supercenter', address: '4651 Firestone Blvd, South Gate, CA 90280', city: 'South Gate', state: 'CA', postalCode: '90280', keys: [['blue', 1], ['switch2', 1], ['quest', 1]], customer: 'Nina P.' },
    { storeId: '5154', name: 'Rosemead Supercenter', address: '1827 Walnut Grove Ave, Rosemead, CA 91770', city: 'Rosemead', state: 'CA', postalCode: '91770', keys: [['black', 1], ['switch2', 1], ['quest', 1]], customer: 'Omar V.' },
    { storeId: '5686', name: 'Burbank Supercenter', address: '1301 N Victory Pl, Burbank, CA 91502', city: 'Burbank', state: 'CA', postalCode: '91502', keys: [['switch2', 1], ['quest', 1]], customer: 'Lila G.' },
    { storeId: '2110', name: 'Paramount Supercenter', address: '14501 Lakewood Blvd, Paramount, CA 90723', city: 'Paramount', state: 'CA', postalCode: '90723', keys: [['black13', 1], ['blue13', 1], ['switch2', 1], ['quest', 1]], customer: 'Hugo M.' },
    { storeId: '4101', name: 'Long Beach E S St Supercenter', address: '3705 E South St, Long Beach, CA 90805', city: 'Long Beach', state: 'CA', postalCode: '90805', keys: [['blue', 1], ['switch2', 1], ['quest', 1]], customer: 'Priya S.' },
    { storeId: '3477', name: 'Long Beach Carson Blvd Supercenter', address: '7250 Carson Blvd, Long Beach, CA 90808', city: 'Long Beach', state: 'CA', postalCode: '90808', keys: [['blue', 1], ['switch2', 1], ['quest', 1]], customer: 'Evan R.' },
    { storeId: '2609', name: 'Lakewood Supercenter', address: '2770 E Carson St, Lakewood, CA 90712', city: 'Lakewood', state: 'CA', postalCode: '90712', keys: [['switch2', 1], ['quest', 1]], customer: 'Chloe D.' },
    { storeId: '2568', name: 'Panorama City By The Mall Vannuys Blvd Store', address: '8333 Van Nuys Blvd, Panorama City, CA 91402', city: 'Panorama City', state: 'CA', postalCode: '91402', keys: [['switch2', 1], ['quest', 1]], customer: 'Mateo L.' },
    { storeId: '2886', name: 'Pico Rivera Supercenter', address: '8500 Washington Blvd, Pico Rivera, CA 90660', city: 'Pico Rivera', state: 'CA', postalCode: '90660', keys: [['switch2', 1], ['quest', 1]], customer: 'Sofia B.' },
    { storeId: '3522', name: 'Baldwin Park Supercenter', address: '3250 Big Dalton Ave, Baldwin Park, CA 91706', city: 'Baldwin Park', state: 'CA', postalCode: '91706', keys: [['switch2', 1], ['quest', 1]], customer: 'Jonah K.' },
    { storeId: '2526', name: 'Porter Ranch Supercenter', address: '19821 Rinaldi St, Porter Ranch, CA 91326', city: 'Porter Ranch', state: 'CA', postalCode: '91326', keys: [['switch2', 2], ['quest', 1]], customer: 'Amira C.' },
    { storeId: '5152', name: 'West Hills Store', address: '6433 Fallbrook Ave, West Hills, CA 91307', city: 'West Hills', state: 'CA', postalCode: '91307', keys: [['black', 1], ['switch2', 1], ['quest', 1]], customer: 'Felix N.' },
    { storeId: '2401', name: 'Duarte Store', address: '1600 Mountain Ave, Duarte, CA 91010', city: 'Duarte', state: 'CA', postalCode: '91010', keys: [['black', 1], ['blue', 1], ['switch2', 1], ['quest', 1]], customer: 'Greta H.' },
    { storeId: '2948', name: 'Santa Fe Springs Supercenter', address: '13310 Telegraph Rd, Santa Fe Springs, CA 90670', city: 'Santa Fe Springs', state: 'CA', postalCode: '90670', keys: [['black', 1], ['blue', 1], ['switch2', 1], ['quest', 1]], customer: 'Isaac W.' },
    { storeId: '2251', name: 'City Of Industry Supercenter', address: '17150 Gale Ave, City of Industry, CA 91745', city: 'City of Industry', state: 'CA', postalCode: '91745', keys: [['black', 1], ['blue', 1], ['switch2', 1], ['quest', 1]], customer: 'Paige T.' },
    { storeId: '4132', name: 'Downey Apollo Way Supercenter', address: '9001 Apollo Way, Downey, CA 90242', city: 'Downey', state: 'CA', postalCode: '90242', keys: [['switch2', 1], ['quest', 1]], customer: 'Noel F.' },
    { storeId: '2292', name: 'Covina Supercenter', address: '1275 N Azusa Ave, Covina, CA 91722', city: 'Covina', state: 'CA', postalCode: '91722', keys: [['switch2', 1], ['quest', 1]], customer: 'Vera J.' },
    { storeId: '2082', name: 'Cerritos Supercenter', address: '12701 Towne Center Dr, Cerritos, CA 90703', city: 'Cerritos', state: 'CA', postalCode: '90703', keys: [['switch2', 1], ['quest', 1]], customer: 'Miles A.' }
  ];
  window.StockOffers = stores.map((store, index) => {
    const id = 'ST-' + store.storeId;
    const orderLines = store.keys.map(([key, qty], line) => {
      const product = products[key];
      return {
        id: id + '-' + (line + 1),
        name: product.name,
        size: product.size,
        qty,
        price: product.price,
        code: product.code,
        requestedBarcode: product.code,
        barcodeMatch: 'verified',
        aisle: product.aisle,
        image: product.image,
        requiresSerial: false
      };
    });
    const snapshot = { storeId: store.storeId, retailer: 'Walmart', name: store.name, address: store.address, city: store.city, state: store.state, postalCode: store.postalCode };
    return {
      id,
      ticket: String(620120800 + index),
      type: 'shopping',
      sparkOffer: true,
      base: 3800 + index * 120,
      tip: 900 + (index % 4) * 150,
      incentive: 0,
      eligible: '',
      justForYou: index < 2,
      timerSeconds: 45,
      tags: ['Shopping'],
      miles: Number((3.1 + index * 0.4).toFixed(1)),
      mins: 22 + index,
      drops: 1,
      items: orderLines.reduce((sum, line) => sum + line.qty, 0),
      store: store.name + ' #' + store.storeId,
      zone: store.city,
      sparkPlace: store.name + ' #' + store.storeId + ' · ' + store.city,
      storeSnapshot: snapshot,
      time: 'ASAP',
      tag: 'Shopping',
      customers: [store.customer],
      orderLines
    };
  });
})();
