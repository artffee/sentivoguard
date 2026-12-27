// Renewal must not mint another paid lease during the suspension.
module.exports = (_req, res) => {
  res.statusCode = 403;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ok:false,error:'license_inactive'}));
};
