(function () {
  function readJson(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || 'null'); }
    catch (_) { return null; }
  }

  function formatDate(value) {
    if (!value) return '—';
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(document.documentElement.lang || 'fr', {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  function formatMoney(value) {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency', currency: 'XAF', maximumFractionDigits: 0
    }).format(Number(value) || 0).replace('XAF', 'FCFA');
  }

  function setText(id, value) {
    document.getElementById(id)?.replaceChildren(String(value ?? '—'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    const confirmed = readJson('confirmedBooking');
    const snapshot = readJson('confirmationSnapshot');
    if (!confirmed || !snapshot?.booking || !snapshot?.guest) {
      sessionStorage.setItem('bookingFlowMessage', 'bookNow.flowNoReservation');
      window.location.replace('/BookNow');
      return;
    }

    const { booking, guest, total } = snapshot;
    const render = () => {
      setText('bookingReference', confirmed.bookingReference || confirmed.confirmationNumber || confirmed.id || '—');
      setText('confirmRoomType', window.roomDisplayName(confirmed.roomType || booking.roomType));
      setText('checkIn', formatDate(confirmed.checkInDate || booking.checkInDate));
      setText('checkOut', formatDate(confirmed.checkOutDate || booking.checkOutDate));
      setText('guestName', confirmed.guestName || `${guest.firstName || ''} ${guest.lastName || ''}`.trim());
      setText('guestEmail', confirmed.guestEmail || guest.email);
      setText('guestPhone', confirmed.guestPhone || guest.phone);
      setText('confirmTotalAmount', formatMoney(confirmed.totalPrice ?? total));
    };
    render();
    window.onLanguage(render);

    sessionStorage.removeItem('bookingDetails');
    sessionStorage.removeItem('bookingDates');
    sessionStorage.removeItem('adults');
    sessionStorage.removeItem('guestDetails');
    sessionStorage.removeItem('paymentMethod');
    sessionStorage.removeItem('paymentStatus');
  });

  window.printConfirmation = () => window.print();
  window.returnToHomepage = () => {
    sessionStorage.removeItem('confirmedBooking');
    sessionStorage.removeItem('confirmationSnapshot');
    window.location.assign('/');
  };
})();
