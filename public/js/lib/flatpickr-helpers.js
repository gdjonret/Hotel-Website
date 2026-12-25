// /public/js/lib/flatpickr-helpers.js
// Flatpickr initialization helpers with Chad timezone support

(function() {
  // Initialize flatpickr with Chad timezone configuration
  window.initFlatpickrChad = function initFlatpickrChad(selector, options = {}) {
    if (typeof flatpickr !== 'function') {
      console.error('Flatpickr not loaded');
      return null;
    }

    const element = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!element) {
      console.error('Element not found:', selector);
      return null;
    }

    // Prevent double initialization
    if (element._flatpickr) {
      return element._flatpickr;
    }

    const todayChad = window.getTodayChad ? window.getTodayChad() : new Date();
    const todayChadStr = window.toYmd ? window.toYmd(todayChad) : null;

    // Default configuration with Chad timezone
    const defaultConfig = {
      dateFormat: 'Y-m-d',
      altInput: true,
      altFormat: 'j M Y',
      allowInput: true,
      disableMobile: true,
      minDate: todayChad,
      onDayCreate(dObj, dStr, fp, dayElem) {
        dayElem.setAttribute('role', 'button');
        dayElem.setAttribute('aria-pressed', String(dayElem.classList.contains('selected')));
        // Remove browser's today class and apply Chad's today
        if (todayChadStr && window.toYmd) {
          const dayStr = window.toYmd(dayElem.dateObj);
          if (dayStr === todayChadStr) {
            dayElem.classList.add('today');
          } else {
            dayElem.classList.remove('today');
          }
        }
      }
    };

    // Merge user options with defaults
    const config = { ...defaultConfig, ...options };

    const picker = flatpickr(element, config);
    window.onLanguage?.(() => {
      const french = document.documentElement.lang === 'fr' && flatpickr.l10ns.fr;
      picker.set('locale', french ? 'fr' : 'default');
      Array.from(picker.monthsDropdownContainer?.options || []).forEach(option => {
        option.textContent = picker.l10n.months.longhand[Number(option.value)];
      });
      if (picker.altInput) {
        picker.altInput.placeholder = element.placeholder;
        // The visible field is a copy made by flatpickr, so it needs the original's name
        picker.altInput.setAttribute('aria-label',
          element.getAttribute('aria-label') || element.labels?.[0]?.textContent.trim() || element.placeholder);
        if (picker.selectedDates[0]) {
          picker.altInput.value = picker.formatDate(picker.selectedDates[0], config.altFormat);
        }
      }
      picker.redraw();
    });
    return picker;
  };

  // Set input value safely (works with flatpickr or regular inputs)
  window.setInputValue = function setInputValue(el, value) {
    if (!el || !value) return;
    const fp = el._flatpickr;
    if (fp && typeof fp.setDate === 'function') {
      fp.setDate(value, true); // triggerChange = true
    } else {
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  // Get adults value safely
  window.getAdultsSafe = function getAdultsSafe(el) {
    if (!el) return null;
    const v = parseInt(el.value, 10);
    return Number.isFinite(v) ? v : null;
  };
})();
