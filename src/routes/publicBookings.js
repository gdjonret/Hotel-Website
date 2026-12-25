const express = require('express');
const publicBookingsController = require('../controllers/publicBookingsController');
const { createBookingValidation, handleValidationErrors } = require('../validators/bookingsValidator');
const router = express.Router();
const completedRequests = new Map();

function replayIdempotentResponse(req, res, next) {
  const key = req.get('Idempotency-Key');
  const cached = key && completedRequests.get(key);
  if (cached && cached.expiresAt > Date.now()) return res.status(cached.status).json(cached.body);
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    // Only successful bookings are replayed: a rejected request must be retryable once corrected.
    if (key && res.statusCode >= 200 && res.statusCode < 300) {
      completedRequests.set(key, { status: res.statusCode, body, expiresAt: Date.now() + 86400000 });
      if (completedRequests.size > 1000) completedRequests.delete(completedRequests.keys().next().value);
    }
    return originalJson(body);
  };
  next();
}

// API endpoints using controller methods with proper validation
router.post("/", replayIdempotentResponse, createBookingValidation, handleValidationErrors, publicBookingsController.createBooking);

module.exports = router;
