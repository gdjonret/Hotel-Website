// Booking page: choose dates and guests, see what is free, pick a room
document.addEventListener('DOMContentLoaded', function () {
  const search = document.querySelector('.rooms-search');
  const results = document.getElementById('roomResults');
  const intro = document.getElementById('roomsIntro');
  const checkinText = document.getElementById('checkinText');
  const checkoutText = document.getElementById('checkoutText');
  const guestsText = document.getElementById('guestsText');
  const fewer = document.getElementById('fewerGuests');
  const more = document.getElementById('moreGuests');
  const maxGuests = Number(results.dataset.maxGuests) || 1;

  window.trackPageView?.('Book Now');

  // Message left by a later step that sent the guest back here
  const flowMessage = sessionStorage.getItem('bookingFlowMessage');
  if (flowMessage) {
    const box = document.getElementById('bookingFlowMessage');
    box.setAttribute('data-i18n', flowMessage);
    box.textContent = window.t(flowMessage);
    box.hidden = false;
    sessionStorage.removeItem('bookingFlowMessage');
  }

  // ----- The stay: link from the homepage, then this tab's last choice, then tonight -----
  const params = new URLSearchParams(location.search);
  const param = (...names) => names.map((name) => params.get(name)).find(Boolean);
  const stored = window.loadBookingState();
  const today = window.toYmd(window.getTodayChad());
  const isStay = ([from, to]) => Boolean(window.parseYmd(from) && window.parseYmd(to) && from >= today && to > from);
  let [checkIn, checkOut] = [
    [param('checkIn', 'arrivalDate', 'checkInDate'), param('checkOut', 'departureDate', 'checkOutDate')],
    [stored.checkIn, stored.checkOut]
  ].find(isStay) || [window.defaultCheckIn, window.defaultCheckOut];
  const clampGuests = (value) => Math.min(maxGuests, Math.max(1, Number(value) || 1));
  let guests = clampGuests(param('adults') ?? stored.adults);
  const wantedRoom = params.get('room') || ''; // chosen on another page: it stays first
  if (['checkIn', 'checkOut', 'adults', 'arrivalDate', 'departureDate', 'room'].some((name) => params.has(name))) {
    history.replaceState({}, '', location.pathname);
  }

  const stayKey = () => [checkIn, checkOut, guests].join('|');
  const checkedFor = () => results.querySelector('.rooms-list').dataset.checkedFor;
  const money = (amount) => new Intl.NumberFormat(document.documentElement.lang || 'fr').format(amount);
  const nights = () => Math.round((window.parseYmd(checkOut) - window.parseYmd(checkIn)) / 86400000);

  // ----- Display -----
  function showDates(from, to) {
    const format = new Intl.DateTimeFormat(document.documentElement.lang || 'fr', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    checkinText.textContent = from ? format.format(window.parseYmd(from)) : window.t('booking.choose');
    checkoutText.textContent = to ? format.format(window.parseYmd(to)) : window.t('booking.choose');
  }

  function showGuests() {
    guestsText.setAttribute('data-i18n-count', guests);
    guestsText.textContent = window.adultCount(guests);
    fewer.disabled = guests <= 1;
    more.disabled = guests >= maxGuests;
  }

  function showPrices() {
    const count = nights();
    results.querySelectorAll('.stay-room').forEach((card) => {
      const rate = Number(card.dataset.price);
      const line = card.querySelector('.stay-room__price span');
      card.querySelector('.stay-room__price strong').textContent = `${money(rate * count)} FCFA`;
      line.removeAttribute('data-i18n');
      line.textContent = window.t('bookNow.priceLine', { nights: window.t('booking.nights', { count }), rate: money(rate) }) || line.textContent;
    });
  }

  // ----- Availability: ask the server again whenever the stay changes -----
  let request = 0;

  // Without an answer for these exact dates and guests, no room can be booked
  function showUnchecked() {
    results.querySelector('.rooms-list').dataset.checkedFor = '';
    results.querySelectorAll('.stay-room .rooms-btn').forEach((button) => {
      button.disabled = false;
      delete button.dataset.book;
      button.dataset.check = '';
      button.setAttribute('data-i18n', 'bookNow.checkRoom');
      button.textContent = window.t('bookNow.checkRoom') || 'Vérifier la disponibilité';
    });
    const message = document.createElement('div');
    message.className = 'rooms-notice rooms-notice--action';
    message.innerHTML = `<p data-i18n="bookNow.checkFailed">Nous ne pouvons pas vérifier les disponibilités pour le moment.</p>
      <div><button type="button" class="rooms-btn" data-retry data-i18n="bookNow.retry">Réessayer</button><a href="tel:+23566425169" class="rooms-btn rooms-btn--outline"><span data-i18n="bookNow.call">Appeler le</span> +235 66 42 51 69</a></div>`;
    message.querySelectorAll('[data-i18n]').forEach((element) => { element.textContent = window.t(element.dataset.i18n) || element.textContent; });
    intro.replaceChildren(message);
  }

  function showChecking() {
    const message = document.createElement('p');
    message.className = 'rooms-intro';
    message.textContent = window.t('bookNow.checking') || '…';
    intro.replaceChildren(message);
  }

  async function checkAvailability() {
    const current = ++request;
    results.setAttribute('aria-busy', 'true');
    showChecking();
    window.saveBookingState({ checkIn, checkOut, adults: guests });
    window.trackEvent?.('Booking', 'Check Availability', `${checkIn} to ${checkOut}, ${guests} guests`);
    let answered = false;
    try {
      const response = await fetch(`${window.bookingPage()}?${new URLSearchParams({ checkIn, checkOut, adults: guests, ...(wantedRoom && { room: wantedRoom }) })}`);
      if (!response.ok) throw new Error(response.status);
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (current !== request) return; // the guest has changed the stay again
      const rooms = page.querySelectorAll('#roomResults .stay-room').length;
      answered = rooms > 0 && page.querySelector('.rooms-list').dataset.checkedFor === stayKey();
      if (answered) {
        intro.replaceChildren(...page.getElementById('roomsIntro').childNodes);
        results.replaceChildren(...page.getElementById('roomResults').childNodes);
      }
    } catch (error) {
      if (current !== request) return;
      console.warn('Availability check failed:', error.message);
    }
    if (!answered) showUnchecked();
    showPrices();
    if (window.i18nReady) window.updateContent();
    results.removeAttribute('aria-busy');
  }

  // ----- Dates -----
  const closeCalendar = () => search.querySelector('.stay-cal').close();
  let picked = [checkIn, checkOut];
  const calendar = window.createStayCalendar({
    anchor: document.getElementById('roomsBar'),
    triggers: { in: document.getElementById('checkinField'), out: document.getElementById('checkoutField') },
    action: 'booking.apply',
    onAction: closeCalendar,
    onChange(from, to) {
      showDates(from, to);
      if (to) picked = [from, to];
    },
    rate: () => {
      const rates = [...results.querySelectorAll('.stay-room')].map((card) => Number(card.dataset.price)).filter((rate) => rate > 0);
      return rates.length ? Math.min(...rates) : 0;
    }
  });

  // The new dates count once the calendar closes
  search.querySelector('.stay-cal').addEventListener('close', () => {
    if (picked[0] === checkIn && picked[1] === checkOut) return;
    [checkIn, checkOut] = picked;
    checkAvailability();
  });

  // ----- Guests -----
  function changeGuests(step, other) {
    guests = clampGuests(guests + step);
    showGuests();
    if (document.activeElement === document.body || document.activeElement.disabled) other.focus(); // the pressed button was just disabled
    checkAvailability();
  }
  fewer.addEventListener('click', () => changeGuests(-1, more));
  more.addEventListener('click', () => changeGuests(1, fewer));

  // ----- Buttons in the messages above the rooms -----
  intro.addEventListener('click', (e) => {
    if (e.target.closest('[data-retry]')) checkAvailability();
    if (e.target.closest('[data-change-dates]')) document.getElementById('checkinField').click();
  });

  // ----- Room cards (replaced after each check, so listen on their container) -----
  results.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    const card = e.target.closest('.stay-room');
    if (!button || !card) return;

    if (button.dataset.photo) {
      const photos = card.querySelector('.stay-room__photos');
      const images = JSON.parse(photos.dataset.images);
      const index = (Number(photos.dataset.index || 0) + Number(button.dataset.photo) + images.length) % images.length;
      photos.dataset.index = index;
      const image = photos.querySelector('img');
      const copies = JSON.parse(photos.dataset.copies || '[]')[index];
      if (copies) image.srcset = copies;
      else image.removeAttribute('srcset');
      image.src = images[index];
      photos.querySelector('.stay-room__nav span').textContent = `${index + 1} / ${images.length}`;
    } else if (results.hasAttribute('aria-busy')) {
      // Wait for the answer for the dates on screen
    } else if ('check' in button.dataset) {
      checkAvailability();
    } else if ('book' in button.dataset) {
      const booking = {
        roomType: card.dataset.label,
        roomTypeId: Number(card.dataset.roomId),
        checkInDate: checkIn,
        checkOutDate: checkOut,
        guests,
        price: Number(card.dataset.price), // per night
        photo: JSON.parse(card.querySelector('.stay-room__photos').dataset.images)[0]
      };
      sessionStorage.setItem('bookingDetails', JSON.stringify(booking));
      window.saveBookingState({ checkIn, checkOut, adults: guests });
      window.trackBookingStep?.('Room Selected', { roomType: booking.roomType, price: booking.price, nights: nights() });
      window.location.href = '/GuestDetails';
    }
  });

  // ----- Start -----
  calendar.setDates(checkIn, checkOut);
  showDates(checkIn, checkOut);
  showGuests();
  showPrices();
  window.saveBookingState({ checkIn, checkOut, adults: guests });
  window.onLanguage(() => {
    showGuests();
    showPrices();
  });
  if (results.querySelector('.stay-room') && checkedFor() !== stayKey()) checkAvailability();
});
