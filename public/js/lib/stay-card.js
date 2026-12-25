// The chosen stay, shown beside every booking step (stay-card.ejs)
(function () {
  function readJson(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || 'null'); } catch (_) { return null; }
  }
  window.readSavedJson = readJson;

  // booking: { roomType, checkInDate, checkOutDate, guests, price (per night), photo }
  window.showStayCard = function showStayCard(booking, total) {
    const lang = document.documentElement.lang || 'fr';
    const money = (amount) => `${new Intl.NumberFormat(lang).format(amount)} FCFA`;
    const set = (id, text) => { if (text) document.getElementById(id).textContent = text; };
    const from = new Date(`${booking.checkInDate}T00:00:00Z`);
    const to = new Date(`${booking.checkOutDate}T00:00:00Z`);
    const day = new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    const nights = Math.round((to - from) / 86400000);

    set('stayRoom', window.roomDisplayName(booking.roomType));
    set('stayFrom', day.format(from));
    set('stayTo', day.format(to));
    // French until the translations arrive
    const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
    const guests = Number(booking.guests);
    set('stayGuests', window.t('bookNow.adultCount', { count: guests }) || plural(guests, 'adulte'));
    set('stayTotalLabel', window.t('bookingSteps.total', { count: nights }) || `Total estimé, ${plural(nights, 'nuit')}`);
    set('stayTotal', money(total ?? Number(booking.price) * nights));
    set('stayRate', window.t('bookingSteps.rate', { rate: money(booking.price) }) || `${money(booking.price)} par nuit, hors taxes et frais éventuels`);

    const photo = document.getElementById('stayPhoto');
    const usual = /deluxe/i.test(booking.roomType) ? '/images/rooms/Deluxe/room.jpg' : '/images/rooms/Standard/room1.jpg';
    if (!photo.src) {
      photo.onerror = () => { photo.onerror = null; photo.src = usual; };
      photo.src = /^(\/[^/]|https:\/\/)/.test(booking.photo || '') ? booking.photo : usual;
      photo.hidden = false;
    }
    photo.alt = window.roomDisplayName(booking.roomType);
  };
})();
