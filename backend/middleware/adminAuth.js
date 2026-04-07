const auth = require('./auth');

// Requires auth + admin role
module.exports = [
  auth,
  (req, res, next) => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }
    next();
  },
];
