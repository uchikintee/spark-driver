const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' };

function json(body, status) {
  return new Response(JSON.stringify(body), { status, headers });
}

export function handleOrderStatus(request) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/orders/status') return json({ error: { code: 'NOT_FOUND' } }, 404);
  if (request.method !== 'GET') return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
  const orderId = url.searchParams.get('orderId');
  if (orderId !== null && orderId.trim().length > 80) return json({ error: { code: 'INVALID_QUERY' } }, 400);
  return json({
    connected: false,
    orderId: orderId ? orderId.trim().slice(0, 80) : '',
    recordStatus: 'unavailable',
    paymentStatus: 'unavailable',
    exitPass: null,
    transaction: null,
    message: 'No authorized order service is connected. Payment and exit status stay unconfirmed.'
  }, 503);
}
