const backendClient = require('./backendClient');

// The backend answers a generic 5xx when a room has sold out, so check availability
// to tell the guest what actually happened.
async function isRoomUnavailable({ roomTypeId, checkInDate, checkOutDate, adults }) {
  try {
    const [types, availability] = await Promise.all([
      backendClient.get('/api/public/room-types'),
      backendClient.get('/api/public/availability', { params: { checkIn: checkInDate, checkOut: checkOutDate, adults } })
    ]);
    const type = types.data.find(item => Number(item.id) === Number(roomTypeId));
    if (!type) return false;
    const match = availability.data.find(item => item.roomType === type.name);
    return !match || match.available <= 0;
  } catch (_) {
    return false;
  }
}

async function bookingFailure(error, bookingData) {
  const status = error.status || 500;
  if (status === 409) return { status, code: 'ROOM_UNAVAILABLE' };
  if (status === 429) return { status, code: 'TOO_MANY_REQUESTS' };
  if (status < 500) return { status, code: 'INVALID_BOOKING' };
  // Timeouts and gateway errors leave the outcome unknown: the booking may or may not exist.
  if (!error.data || [502, 503, 504].includes(status)) return { status: 502, code: 'BOOKING_UNCONFIRMED' };
  if (await isRoomUnavailable(bookingData)) return { status: 409, code: 'ROOM_UNAVAILABLE' };
  return { status, code: 'BOOKING_FAILED' };
}

const bookingsService = {
  // Create a new booking
  async createBooking(bookingData, idempotencyKey) {
    try {
      // Add default status if not provided
      const bookingPayload = { ...bookingData };

      const response = await backendClient.post('/api/public/bookings', bookingPayload, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined
      });
      return response.data;
    } catch (error) {
      throw {
        message: 'Failed to create booking',
        details: error.data || error.message,
        ...(await bookingFailure(error, bookingData))
      };
    }
  },

  // Get all bookings
  async getAllBookings() {
    try {
      const response = await backendClient.get('/bookings');
      return response.data;
    } catch (error) {
      throw {
        message: 'Failed to fetch bookings',
        details: error.data || error.message,
        status: error.status || 500
      };
    }
  },

  // Get a specific booking by ID
  async getBookingById(bookingId) {
    try {
      const response = await backendClient.get(`/bookings/${bookingId}`);
      return response.data;
    } catch (error) {
      throw {
        message: 'Failed to fetch booking',
        details: error.data || error.message,
        status: error.status || 500
      };
    }
  },

  // Update a booking
  async updateBooking(bookingId, updateData) {
    try {
      const response = await backendClient.put(`/bookings/${bookingId}`, updateData);
      return response.data;
    } catch (error) {
      throw {
        message: 'Failed to update booking',
        details: error.data || error.message,
        status: error.status || 500
      };
    }
  },

  // Delete a booking
  async deleteBooking(bookingId) {
    try {
      const response = await backendClient.delete(`/bookings/${bookingId}`);
      return response.data;
    } catch (error) {
      throw {
        message: 'Failed to delete booking',
        details: error.data || error.message,
        status: error.status || 500
      };
    }
  },

  // Additional BFF orchestration methods can be added here
  // For example: booking validation, data transformation, etc.

  // Transform booking data for frontend consumption (DTO mapping)
  transformBookingForFrontend(booking) {
    return {
      id: booking.id,
      roomType: booking.roomType,
      checkInDate: booking.checkin,
      checkOutDate: booking.checkout,
      guestName: booking.guestName,
      guestEmail: booking.guestEmail,
      guestPhone: booking.guestPhone,
      status: booking.status,
      totalAmount: booking.totalAmount,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt
    };
  },

  // Transform frontend data for backend consumption
  transformBookingForBackend(frontendData) {
    return {
      roomNumber: frontendData.roomNumber,
      checkin: frontendData.checkin,
      checkout: frontendData.checkout,
      guestName: frontendData.guestName,
      guestEmail: frontendData.guestEmail,
      guestPhone: frontendData.guestPhone,
      status: frontendData.status || 'PENDING'
    };
  }
};

module.exports = bookingsService;
