const { body, header, validationResult } = require('express-validator');

// Guest text ends up in HTML e-mails, so drop angle brackets but keep everything else readable.
const stripTags = value => typeof value === 'string' ? value.replace(/[<>]/g, '') : value;

const createBookingValidation = [
  body(['guestName', 'guestPhone', 'specialRequests', 'city', 'zipCode', 'country']).customSanitizer(stripTags),
  header('Idempotency-Key').isUUID().withMessage('A valid Idempotency-Key header is required'),
  body('checkInDate').isISO8601({ strict: true }).withMessage('Valid check-in date is required'),
  body('checkOutDate').isISO8601({ strict: true }).withMessage('Valid check-out date is required')
    .custom((value, { req }) => {
      if (value <= req.body.checkInDate) throw new Error('Check-out must be after check-in');
      return true;
    }),
  body('adults').isInt({ min: 1, max: 10 }).withMessage('Adults must be between 1 and 10'),
  body('roomType').trim().isLength({ min: 1, max: 100 }).withMessage('Room type is required'),
  body('roomTypeId').optional({ nullable: true }).isInt({ min: 1 }),
  body('guestName').trim().isLength({ min: 2, max: 120 }).withMessage('Guest name is required'),
  body('guestEmail').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('guestPhone').trim().isLength({ min: 6, max: 30 }).withMessage('Valid phone is required'),
  body('specialRequests').optional().trim().isLength({ max: 2000 }),
  body('city').optional().trim().isLength({ max: 100 }),
  body('zipCode').optional().trim().isLength({ max: 30 }),
  body('country').optional().trim().isLength({ max: 100 }),
  body('currency').equals('XAF').withMessage('Currency must be XAF')
];

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      code: 'INVALID_BOOKING',
      error: 'Validation failed',
      details: errors.array().map(({ path, msg }) => ({ field: path, message: msg }))
    });
  }
  next();
};

module.exports = { createBookingValidation, handleValidationErrors };
