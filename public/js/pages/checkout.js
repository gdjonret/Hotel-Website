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
    window.linkPhone(status);
  }

  let statusKey = null;
  function showStatus(key, type) {
    statusKey = { key, type };
    setStatus(window.t(key), type);
    if (key === 'checkout.errors.ROOM_UNAVAILABLE') {
      const link = document.createElement('a');
      link.href = '/BookNow';
      link.textContent = window.t('checkout.chooseAnother');
      document.getElementById('checkoutStatus').append(' ', link);
    }
  }

  // Reuse the key only when resending the very same booking, so a corrected one is treated as new.
  function idempotencyKeyFor(payload) {
    const { createdAt, ...content } = payload;
    const fingerprint = JSON.stringify(content);
    const saved = readJson('bookingAttempt');
    if (saved?.fingerprint === fingerprint) return saved.key;
    const key = crypto.randomUUID();
    sessionStorage.setItem('bookingAttempt', JSON.stringify({ key, fingerprint }));
    return key;
  }

  const ERROR_CODES = ['ROOM_UNAVAILABLE', 'INVALID_BOOKING', 'TOO_MANY_REQUESTS', 'BOOKING_UNCONFIRMED', 'BOOKING_FAILED'];

  function showGuest() {
    const guest = readJson('guestDetails') || {};
    const countryKey = `countries.${guest.country}`;
    const answers = {
      reviewName: `${guest.firstName || ''} ${guest.lastName || ''}`.trim(),
      reviewEmail: guest.email,
      reviewPhone: guest.phone,
      reviewCountry: guest.country && window.i18next?.exists(countryKey) ? window.t(countryKey) : guest.country,
      reviewCity: guest.city,
      reviewZip: guest.zip,
      reviewSpecialRequests: guest.specialRequests
    };
    Object.entries(answers).forEach(([id, answer]) => {
      const cell = document.getElementById(id);
      cell.textContent = answer || '';
      cell.parentElement.hidden = !answer; // optional questions left empty
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!window.requireBookingState()) return;
    if (!readJson('guestDetails')) {
      window.location.replace('/GuestDetails');
      return;
    }
    window.trackPageView?.('Checkout');
    window.trackBookingStep?.('Checkout Page');

    const render = () => {
      window.showStayCard(window.getBookingDetails());
      showGuest();
    };
    render();
    window.onLanguage(async () => {
      render();
      await window.loadCountries(); // country names come separately
      showGuest();
    });

    const button = document.getElementById('confirmReservationButton');
    window.onLanguage(() => { if (statusKey) showStatus(statusKey.key, statusKey.type); });

    const setButtonText = (key) => {
      const label = button.querySelector('span');
      label.setAttribute('data-i18n', key);
      label.textContent = window.t(key);
    };

    button.addEventListener('click', async () => {
      const booking = readJson('bookingDetails');
      const guest = readJson('guestDetails');
      if (!window.hasValidBookingState?.() || !guest?.email) {
        showStatus('checkout.errors.incomplete', 'error');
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

      const idempotencyKey = idempotencyKeyFor(payload);

      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      setButtonText('checkout.confirming');
      showStatus('checkout.saving', 'loading');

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
        if (!response.ok) {
          throw Object.assign(new Error('Booking rejected'), {
            code: response.status === 429 ? 'TOO_MANY_REQUESTS' : result.code || 'BOOKING_FAILED'
          });
        }

        sessionStorage.setItem('confirmedBooking', JSON.stringify(result));
        sessionStorage.setItem('confirmationSnapshot', JSON.stringify({ booking, guest, total, bookedAt: payload.createdAt }));
        sessionStorage.removeItem('bookingAttempt');
        window.location.assign('/confirmation');
      } catch (error) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        setButtonText('checkout.confirm');
        // No code means the request itself failed, so the outcome is unknown
        const code = ERROR_CODES.includes(error.code) ? error.code : 'BOOKING_UNCONFIRMED';
        showStatus(`checkout.errors.${code}`, 'error');
      }
    });
  });
})();
