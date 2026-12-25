// /public/js/lib/booking.js

(function () {
    // ----- State Management -----
    // Keep personal booking state scoped to the current browser tab.
    window.saveBookingState = function saveBookingState({ checkIn, checkOut, adults }) {
      const dates = JSON.stringify({ checkInDate: checkIn, checkOutDate: checkOut });
      try {
        if (checkIn || checkOut) {
          sessionStorage.setItem('bookingDates', dates);
        }
        if (adults != null) {
          sessionStorage.setItem('adults', String(adults));
        }
      } catch (_) {}
    };

    window.loadBookingState = function loadBookingState() {
      let dates = null, adults = null;
      try {
        dates = JSON.parse(sessionStorage.getItem('bookingDates') || 'null');
        adults = sessionStorage.getItem('adults');
      } catch (_) {}
      return {
        checkIn: dates?.checkInDate || dates?.checkIn || null,
        checkOut: dates?.checkOutDate || dates?.checkOut || null,
        adults: adults != null ? adults : null
      };
    };

    // ----- Safe getters from storage -----
    function getBookingDetails() {
      try {
        const raw = sessionStorage.getItem('bookingDetails');
        return raw ? JSON.parse(raw) : null;
      } catch (_) { return null; }
    }
    window.getBookingDetails = getBookingDetails;

    window.hasValidBookingState = function hasValidBookingState() {
      const booking = getBookingDetails();
      if (!booking) return false;
      const adults = Number(booking.guests);
      const price = Number(booking.price);
      return Boolean(
        booking.roomType &&
        booking.roomTypeId &&
        /^\d{4}-\d{2}-\d{2}$/.test(booking.checkInDate || '') &&
        /^\d{4}-\d{2}-\d{2}$/.test(booking.checkOutDate || '') &&
        booking.checkOutDate > booking.checkInDate &&
        Number.isInteger(adults) && adults > 0 &&
        Number.isFinite(price) && price > 0
      );
    };

    window.requireBookingState = function requireBookingState(destination = '/BookNow') {
      if (window.hasValidBookingState()) return true;
      sessionStorage.setItem('bookingFlowMessage', 'bookNow.flowSelectRoom');
      window.location.replace(destination);
      return false;
    };
  
    function getBookingDates() {
      try {
        // Primary source: bookingDetails with standardized property names
        const bookingDetails = getBookingDetails();
        if (bookingDetails && (bookingDetails.checkInDate || bookingDetails.checkOutDate)) {
          return {
            checkInDate: bookingDetails.checkInDate,
            checkOutDate: bookingDetails.checkOutDate
          };
        }
        // Legacy fallback for checkIn/checkOut format
        if (bookingDetails && (bookingDetails.checkIn || bookingDetails.checkOut)) {
          return {
            checkInDate: bookingDetails.checkIn,
            checkOutDate: bookingDetails.checkOut
          };
        }
        return null;
      } catch (_) { return null; }
    }
  
    function getAdults() {
      try {
        // First try bookingDetails
        const bookingDetails = getBookingDetails();
        if (bookingDetails && bookingDetails.guests) {
          return bookingDetails.guests;
        }
        // Fallback to separate storage
        return sessionStorage.getItem('adults') ?? null;
      } catch (_) { return null; }
    }
  
    // ----- Core calculations -----
    function nightsBetween(ci, co) {
      if (!ci || !co) return 0;
      // Parse dates without timezone issues
      const [inYear, inMonth, inDay] = ci.split('-').map(Number);
      const [outYear, outMonth, outDay] = co.split('-').map(Number);
      
      const a = new Date(inYear, inMonth - 1, inDay);
      const b = new Date(outYear, outMonth - 1, outDay);
      
      if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
      const diff = (b - a) / (1000 * 60 * 60 * 24);
      return diff > 0 ? Math.floor(diff) : 0;
    }
  
    function fmtDate(d) {
    // If you have formatters in /js/lib/dates.js, use them:
    if (typeof window.formatDate === 'function') {
      try { return window.formatDate(d); } catch (_) {}
    }
    if (!d) return 'N/A';
    
    // Parse date without timezone issues
    const [year, month, day] = d.split('-').map(Number);
    const dt = new Date(year, month - 1, day);
    
    if (Number.isNaN(dt.getTime())) return d;
    return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
  
    function fmtMoney(n) {
      if (n == null || Number.isNaN(n)) return 'N/A';
      try { 
        // Format as FCFA with space and no decimal places
        return new Intl.NumberFormat('fr-FR', { 
          style: 'currency', 
          currency: 'XAF',
          minimumFractionDigits: 0,
          maximumFractionDigits: 0
        }).format(n).replace('XAF', 'FCFA'); 
      }
      catch (_) { return `${Number(n).toFixed(0)} FCFA`; }
    }
  
    function setText(id, v) {
      const el = document.getElementById(id);
      if (el) el.textContent = (v ?? 'N/A');
    }
  
    // ----- Public: call this on any page that shows the summary -----
  window.loadBookingSummary = function loadBookingSummary() {
    try {
      if (!window.hasValidBookingState()) return false;
      const bookingDetails = getBookingDetails() || {};
      const dates = getBookingDates() || {};
      const adults = getAdults();

      const roomType = bookingDetails.roomType || 'N/A';
      const pricePerNight = parseFloat(bookingDetails.price || 0) || 0;

      // Use standardized property names (checkInDate/checkOutDate)
      const checkInDate = dates.checkInDate || null;
      const checkOutDate = dates.checkOutDate || null;

      // Calculate nights and total correctly
      const nights = nightsBetween(checkInDate, checkOutDate);
      const total = pricePerNight * nights;
    
    // Update DOM elements that exist in booking-summary.ejs (use local time for display)
    if (checkInDate) {
      try {
        const [y, m, d] = checkInDate.split('-').map(Number);
        const checkInDateObj = new Date(y, m - 1, d);
        if (!isNaN(checkInDateObj.getTime())) {
          setText('checkInDay', checkInDateObj.getDate());
          setText('checkInMonthYear', checkInDateObj.toLocaleDateString(document.documentElement.lang || 'fr', { month: 'long', year: 'numeric' }));
        }
      } catch (e) {
        console.error('Error parsing check-in date:', e);
      }
    }
    if (checkOutDate) {
      try {
        const [y, m, d] = checkOutDate.split('-').map(Number);
        const checkOutDateObj = new Date(y, m - 1, d);
        if (!isNaN(checkOutDateObj.getTime())) {
          setText('checkOutDay', checkOutDateObj.getDate());
          setText('checkOutMonthYear', checkOutDateObj.toLocaleDateString(document.documentElement.lang || 'fr', { month: 'long', year: 'numeric' }));
        }
      } catch (e) {
        console.error('Error parsing check-out date:', e);
      }
    }  
      
      setText('numberOfGuests', String(adults));
      setText('numberOfNights', String(nights));
      setText('totalAmount', fmtMoney(total));
      setText('summaryRoomType', window.roomDisplayName(roomType));
      setText('summaryRoomRate', `${fmtMoney(pricePerNight)} ${window.t('bookingSummary.perNight') || '/ nuit'}`);

      // Legacy DOM updates for other pages
      setText('roomType', roomType);
      setText('checkInDate', checkInDate ? fmtDate(checkInDate) : 'N/A');
      setText('checkOutDate', checkOutDate ? fmtDate(checkOutDate) : 'N/A');

      // If your confirmation page mirrors these fields elsewhere:
      if (document.getElementById('confirmTotalAmount')) {
        setText('confirmTotalAmount', fmtMoney(total));
      }
      if (document.getElementById('roomRate')) {
        setText('roomRate', `${fmtMoney(pricePerNight)}/night`);
      }
      return true;
    } catch (error) {
      console.error('Error loading booking summary:', error);
      return false;
    }
  };
  })();
