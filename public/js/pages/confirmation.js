(function () {
  function readJson(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || 'null'); }
    catch (_) { return null; }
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

    const { booking, guest, total, bookedAt } = snapshot;
    const render = () => {
      if (bookedAt) setText('bookedOn', new Intl.DateTimeFormat(document.documentElement.lang || 'fr', { dateStyle: 'long' }).format(new Date(bookedAt)));
      setText('bookingReference', confirmed.bookingReference || confirmed.confirmationNumber || confirmed.id || '—');
      window.showStayCard({
        ...booking,
        roomType: confirmed.roomType || booking.roomType,
        checkInDate: confirmed.checkInDate || booking.checkInDate,
        checkOutDate: confirmed.checkOutDate || booking.checkOutDate
      }, Number(confirmed.totalPrice ?? total));
      setText('guestName', confirmed.guestName || `${guest.firstName || ''} ${guest.lastName || ''}`.trim());
      setText('guestEmail', confirmed.guestEmail || guest.email);
      setText('guestPhone', confirmed.guestPhone || guest.phone);
    };
    render();
    window.onLanguage(render);

    sessionStorage.removeItem('bookingDetails');
    sessionStorage.removeItem('bookingDates');
    sessionStorage.removeItem('adults');
    sessionStorage.removeItem('guestDetails');
    sessionStorage.removeItem('paymentMethod');
    sessionStorage.removeItem('paymentStatus');

    document.getElementById('printConfirmation').addEventListener('click', () => window.print());
    document.getElementById('returnHome').addEventListener('click', () => {
      sessionStorage.removeItem('confirmedBooking');
      sessionStorage.removeItem('confirmationSnapshot');
    });
  });
})();
