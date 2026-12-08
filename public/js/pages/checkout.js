(function () {
  function readJson(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || 'null'); }
    catch (_) { return null; }
  }

  function nightsBetween(checkIn, checkOut) {
    const start = Date.parse(`${checkIn}T00:00:00Z`);
    const end = Date.parse(`${checkOut}T00:00:00Z`);
    return Number.isFinite(start) && Number.isFinite(end) ? Math.round((end - start) / 86400000) : 0;
  }

  function setStatus(message, type) {
    const status = document.getElementById('checkoutStatus');
    if (!status) return;
    status.className = `checkout-status ${type ? `checkout-status--${type}` : ''}`;
    status.textContent = message;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('confirmReservationButton');
    if (!button) return;

    button.addEventListener('click', async () => {
      const booking = readJson('bookingDetails');
      const guest = readJson('guestDetails');
      if (!window.hasValidBookingState?.() || !guest?.email) {
        setStatus('Votre réservation est incomplète. Revenez à l’étape précédente.', 'error');
        return;
      }

      const nights = nightsBetween(booking.checkInDate, booking.checkOutDate);
      const total = Number(booking.price) * nights;
      const payload = {
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate,
        adults: Number(booking.guests),
        roomType: booking.roomType,
        roomTypeId: Number(booking.roomTypeId),
        guestName: `${guest.firstName || ''} ${guest.lastName || ''}`.trim(),
        guestEmail: guest.email,
        guestPhone: guest.phone,
        totalPrice: total,
        pricePerNight: Number(booking.price),
        currency: 'XAF',
        specialRequests: guest.specialRequests || '',
        city: guest.city || '',
        zipCode: guest.zip || '',
        country: guest.country || '',
        source: 'WEB',
        createdAt: new Date().toISOString()
      };

      let idempotencyKey = sessionStorage.getItem('bookingIdempotencyKey');
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID();
        sessionStorage.setItem('bookingIdempotencyKey', idempotencyKey);
      }

      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.querySelector('span').textContent = 'Confirmation en cours…';
      setStatus('Nous vérifions la disponibilité et enregistrons votre réservation.', 'loading');

      try {
        const response = await fetch('/api/bookings', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Idempotency-Key': idempotencyKey
          },
          body: JSON.stringify(payload)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.message || result.error || 'La réservation n’a pas pu être confirmée.');

        sessionStorage.setItem('confirmedBooking', JSON.stringify(result));
        sessionStorage.setItem('confirmationSnapshot', JSON.stringify({ booking, guest, total }));
        sessionStorage.removeItem('bookingIdempotencyKey');
        window.location.assign('/confirmation');
      } catch (error) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.querySelector('span').textContent = 'Confirmer la réservation';
        setStatus(error.message || 'Une erreur est survenue. Veuillez réessayer.', 'error');
      }
    });
  });
})();
