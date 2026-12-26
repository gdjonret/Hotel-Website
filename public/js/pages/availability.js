// Homepage booking bar: dates, guests, then on to the rooms
document.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('availabilityForm');
  if (!form) return;

  const adults = document.getElementById('adults');
  const guests = document.getElementById('guestsText');
  const fields = {
    in: { input: document.getElementById('arrivalDate'), text: document.getElementById('arrivalText') },
    out: { input: document.getElementById('departureDate'), text: document.getElementById('departureText') }
  };
  let maxGuests = 2;
  let nightlyRate = 0;

  function showDate({ input, text }, ymd) {
    input.value = ymd || '';
    text.classList.toggle('is-empty', !ymd);
    text.textContent = ymd
      ? new Intl.DateTimeFormat(document.documentElement.lang, { weekday: 'short', day: 'numeric', month: 'short' }).format(window.parseYmd(ymd))
      : window.t('booking.choose') || text.textContent;
  }

  const calendar = window.createStayCalendar({
    anchor: document.getElementById('stayBar'),
    triggers: { in: document.getElementById('arrivalField'), out: document.getElementById('departureField') },
    action: 'booking.seeRooms',
    onAction: () => form.requestSubmit(),
    onChange(checkIn, checkOut) {
      showDate(fields.in, checkIn);
      showDate(fields.out, checkOut);
    },
    rate: () => nightlyRate
  });

  function showGuests() {
    const count = Number(adults.value);
    guests.setAttribute('data-i18n-count', count);
    guests.textContent = window.adultCount(count);
    document.getElementById('fewerGuests').disabled = count <= 1;
    document.getElementById('moreGuests').disabled = count >= maxGuests;
  }

  function changeGuests(step) {
    adults.value = Math.min(maxGuests, Math.max(1, Number(adults.value) + step));
    showGuests();
  }
  document.getElementById('fewerGuests').addEventListener('click', () => changeGuests(-1));
  document.getElementById('moreGuests').addEventListener('click', () => changeGuests(1));

  window.onLanguage(() => {
    showDate(fields.in, fields.in.input.value);
    showDate(fields.out, fields.out.input.value);
    showGuests();
  });

  // Starting price and guest limit. The bar works without them, only without a price.
  fetch('/api/stay-options')
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error(response.status))))
    .then((options) => {
      maxGuests = options.maxGuests;
      nightlyRate = options.fromRate;
      changeGuests(0);
      document.querySelectorAll('[data-rate]').forEach((price) => {
        const rate = options.rates[price.dataset.rate];
        if (rate) price.textContent = `${new Intl.NumberFormat(document.documentElement.lang).format(rate)} FCFA`;
      });
      calendar.refresh();
    })
    .catch((error) => console.warn('Room prices unavailable:', error.message));

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const checkIn = fields.in.input.value;
    const checkOut = fields.out.input.value;
    if (!checkIn || !checkOut) {
      calendar.askForDates();
      return;
    }
    window.saveBookingState({ checkIn, checkOut, adults: adults.value });
    window.location.href = `${window.bookingPage()}?${new URLSearchParams({ checkIn, checkOut, adults: adults.value })}`;
  });
});
