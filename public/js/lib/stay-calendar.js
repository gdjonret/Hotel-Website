// /public/js/lib/stay-calendar.js
// One calendar for the whole stay, shared by the homepage and the booking page.
// Wide screens: two months in a panel under the search bar. Phones: one month in a bottom sheet.
(function () {
  const DAY = 86400000;

  // options:
  //   anchor    element the panel is attached to
  //   triggers  { in, out } elements that open the calendar
  //   action    translation key of the button shown on phones
  //   onAction  called when that button is pressed with complete dates
  //   onChange  (checkIn, checkOut) as YYYY-MM-DD; checkOut is null until it is chosen
  //   rate      () => lowest price per night, or 0 when unknown
  window.createStayCalendar = function createStayCalendar({ anchor, triggers, action, onAction, onChange, rate }) {
    const wide = window.matchMedia('(min-width: 768px)');
    const dialog = document.createElement('dialog');
    dialog.className = 'stay-cal';
    dialog.innerHTML = `
      <div class="stay-cal__panel">
        <div class="stay-cal__head">
          <strong id="stayCalTitle" data-i18n="booking.yourDates">Vos dates</strong>
          <button type="button" class="stay-cal__close" data-i18n="[aria-label]booking.close" aria-label="Fermer"><i class="fas fa-times" aria-hidden="true"></i></button>
        </div>
        <div class="stay-cal__body"><input type="hidden"></div>
        <div class="stay-cal__foot">
          <p class="stay-cal__summary" aria-live="polite"></p>
          <button type="button" class="stay-cal__go" data-i18n="${action}">Voir les chambres</button>
        </div>
      </div>`;
    dialog.setAttribute('aria-labelledby', 'stayCalTitle');
    anchor.append(dialog);

    const summary = dialog.querySelector('.stay-cal__summary');
    let stay = [];     // last complete [arrival, departure]
    let arrival = null; // arrival waiting for a departure

    const picker = window.initFlatpickrChad(dialog.querySelector('input'), {
      inline: true,
      mode: 'range',
      altInput: false,
      showMonths: wide.matches ? 2 : 1,
      monthSelectorType: 'static',
      ariaDateFormat: 'l j F Y',
      onChange(dates) {
        const [first, second] = dates;
        if (second && arrival && first < arrival) {
          // A day before the chosen arrival becomes the new arrival
          arrival = first;
          picker.setDate([first]);
        } else if (second && second > first) {
          stay = [first, second];
          arrival = null;
        } else {
          arrival = first;
          if (second) picker.setDate([first]); // same day twice: still waiting for a departure
        }
        update();
      }
    });

    // Flatpickr's month arrows are plain spans: make them usable by keyboard and screen readers
    [[picker.prevMonthNav, -1, 'booking.previousMonth'], [picker.nextMonthNav, 1, 'booking.nextMonth']].forEach(([arrow, step, label]) => {
      arrow.setAttribute('role', 'button');
      arrow.tabIndex = 0;
      arrow.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        if (!arrow.classList.contains('flatpickr-disabled')) picker.changeMonth(step);
      });
      window.onLanguage(() => arrow.setAttribute('aria-label', window.t(label)));
    });

    function showSummary() {
      summary.classList.remove('is-error');
      if (arrival || !stay.length) {
        summary.textContent = window.t(arrival ? 'booking.pickCheckOut' : 'booking.pickCheckIn');
        return;
      }
      const count = Math.round((stay[1] - stay[0]) / DAY);
      const price = rate() * count;
      const total = new Intl.NumberFormat(document.documentElement.lang || 'fr').format(price);
      const line = document.createElement('strong');
      line.textContent = window.t('booking.nights', { count }) + (price ? ` · ${window.t('booking.from', { total })}` : '');
      summary.replaceChildren(line);
      if (price) {
        const note = document.createElement('small');
        note.textContent = window.t('booking.priceNote');
        summary.append(note);
      }
    }

    function update() {
      triggers.in.classList.toggle('is-picking', dialog.open && !arrival);
      triggers.out.classList.toggle('is-picking', dialog.open && !!arrival);
      showSummary();
      if (arrival) onChange(window.toYmd(arrival), null);
      else if (stay.length) onChange(window.toYmd(stay[0]), window.toYmd(stay[1]));
    }

    function open(field) {
      if (!dialog.open) {
        if (wide.matches) dialog.show();
        else dialog.showModal();
        triggers.in.setAttribute('aria-expanded', 'true');
        triggers.out.setAttribute('aria-expanded', 'true');
        const box = dialog.getBoundingClientRect();
        if (wide.matches && (box.bottom > window.innerHeight || anchor.getBoundingClientRect().top < 0)) {
          anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      // "Departure" keeps the arrival and only asks for a new departure
      if (field === 'out' && !arrival && stay.length) arrival = stay[0];
      else if (field === 'in' && arrival) arrival = null;
      picker.setDate(arrival ? [arrival] : stay);
      if (arrival || stay.length) picker.jumpToDate(arrival || stay[0]);
      update();
      (dialog.querySelector('.flatpickr-day.selected:not(.hidden)') ||
        dialog.querySelector('.flatpickr-day:not(.flatpickr-disabled):not(.hidden)'))?.focus({ preventScroll: true });
    }

    function close() {
      if (dialog.open) dialog.close();
    }

    dialog.addEventListener('close', () => {
      triggers.in.setAttribute('aria-expanded', 'false');
      triggers.out.setAttribute('aria-expanded', 'false');
      if (stay.length) arrival = null; // unfinished change: keep the previous dates
      update();
    });

    // Before Flatpickr, which would swallow the key
    dialog.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    }, true);

    dialog.querySelector('.stay-cal__close').addEventListener('click', close);
    dialog.querySelector('.stay-cal__go').addEventListener('click', () => {
      if (stay.length && !arrival) onAction();
      else summary.classList.add('is-error');
    });
    dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); }); // tap beside the sheet
    document.addEventListener('mousedown', (e) => { if (!anchor.contains(e.target)) close(); });

    wide.addEventListener('change', () => {
      close();
      picker.set('showMonths', wide.matches ? 2 : 1);
    });

    ['in', 'out'].forEach((field) => {
      triggers[field].setAttribute('aria-haspopup', 'dialog');
      triggers[field].setAttribute('aria-expanded', 'false');
      triggers[field].addEventListener('click', () => open(field));
    });

    window.onLanguage(update);

    return {
      open,
      refresh: showSummary,
      // Missing dates: open on the field that needs an answer
      askForDates() {
        open(arrival ? 'out' : 'in');
        summary.classList.add('is-error');
      },
      setDates(checkIn, checkOut) {
        const today = window.getTodayChad();
        const from = window.parseYmd(checkIn);
        const to = window.parseYmd(checkOut);
        if (!from || !to || from < today || to <= from) return;
        stay = [from, to];
        arrival = null;
        picker.setDate(stay);
        update();
      }
    };
  };
})();
