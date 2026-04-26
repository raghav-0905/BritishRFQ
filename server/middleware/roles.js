/**
 * Role-based authorization guards
 */

function isBuyer(req, res, next) {
  if (req.user.role !== 'buyer') {
    return res.status(403).json({ error: 'Access denied. Buyer role required.' });
  }
  next();
}

function isSupplier(req, res, next) {
  if (req.user.role !== 'supplier') {
    return res.status(403).json({ error: 'Access denied. Supplier role required.' });
  }
  next();
}

module.exports = { isBuyer, isSupplier };
