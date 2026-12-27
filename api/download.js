// Free-only release. No Stripe, store, redirect or key generation on this route.
module.exports = (_req, res) => {
  res.statusCode = 410;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: false, error: 'download_paused' }));
};
