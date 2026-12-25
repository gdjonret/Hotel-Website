// /public/js/pages/bookNow.js
(function () {
    // -------- selectors on BookNow page --------
    const SEL = {
      checkin: '#checkin',
      checkout: '#checkout',
      adults: '#adults',
      searchForm: '#searchForm', // if present
    };
  
    // -------- tiny utils --------
    const qs = (s) => document.querySelector(s);
    const getParam = (p) => new URLSearchParams(window.location.search).get(p);
  
    // Use centralized utilities from /js/lib/
    const parseYmd = window.parseYmd;
    const toYmd = window.toYmd;
    const getTodayChad = window.getTodayChad;
    const setInputValue = window.setInputValue;
    const getAdultsSafe = window.getAdultsSafe;
    const saveState = window.saveBookingState;
    const loadState = window.loadBookingState;

    function getDefaultValues() {
      // Get server-provided defaults from template
      const defaultCheckIn = window.defaultCheckIn || null;
      const defaultCheckOut = window.defaultCheckOut || null;
      const defaultGuests = window.defaultGuests || 1;
      
      return {
        checkIn: defaultCheckIn,
        checkOut: defaultCheckOut,
        adults: defaultGuests
      };
    }
  
    // Same key rules as amenityKey() in BookNow.ejs; unknown amenities keep their original text
    function amenityName(text) {
      const key = String(text).toLowerCase()
        .replace(/wi[-\s]?fi/g, 'wifi')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .replace(/^[0-9]/, (digit) => `n_${digit}`);
      return window.i18next?.exists(`amenityNames.${key}`) ? window.t(`amenityNames.${key}`) : text;
    }

    function stripQuery() {
      if (history.replaceState) history.replaceState({}, '', location.pathname);
    }
  
    document.addEventListener('DOMContentLoaded', function () {
      const flowMessage = sessionStorage.getItem('bookingFlowMessage');
      const flowMessageElement = document.getElementById('bookingFlowMessage');
      if (flowMessage && flowMessageElement) {
        flowMessageElement.setAttribute('data-i18n', flowMessage);
        flowMessageElement.textContent = window.t(flowMessage);
        flowMessageElement.hidden = false;
        sessionStorage.removeItem('bookingFlowMessage');
      }
      // Track page view
      if (window.trackPageView) {
        window.trackPageView('Book Now');
      }

      const $in = qs(SEL.checkin);
      const $out = qs(SEL.checkout);
      const $ad = qs(SEL.adults);
      const $form = qs(SEL.searchForm);

      if (!$in || !$out || !$ad) return; // required elements

      // Modern card interface elements
      const $checkinDisplay = qs('#checkin-display');
      const $checkinMonth = $checkinDisplay?.nextElementSibling;
      const $checkoutDisplay = qs('#checkout-display');
      const $checkoutMonth = $checkoutDisplay?.nextElementSibling;
      const $adultsDisplay = qs('#adults-display');
      const $checkinCard = qs('.booking-card:nth-child(2)');
      const $checkoutCard = qs('.booking-card:nth-child(3)');
      const $adultsCard = qs('.booking-card.adults-card');

      // Function to update card displays
      function updateCardDisplays(explicitCheckIn, explicitCheckOut) {
        // Update check-in display
        const checkInDisplayValue = toYmd($in.value || $in._flatpickr?.altInput?.value);
        if ($checkinDisplay && checkInDisplayValue) {
          const date = parseYmd(checkInDisplayValue);
          if (date) {
            $checkinDisplay.textContent = date.getDate();
            if ($checkinMonth) {
              $checkinMonth.textContent = date.toLocaleDateString(document.documentElement.lang, { month: 'short', year: 'numeric' });
            }
          }
        }

        // Update check-out display
        const checkOutDisplayValue = toYmd($out.value || $out._flatpickr?.altInput?.value);
        if ($checkoutDisplay && checkOutDisplayValue) {
          const date = parseYmd(checkOutDisplayValue);
          if (date) {
            $checkoutDisplay.textContent = date.getDate();
            if ($checkoutMonth) {
              $checkoutMonth.textContent = date.toLocaleDateString(document.documentElement.lang, { month: 'short', year: 'numeric' });
            }
          }
        }

        // Update adults display
        if ($adultsDisplay && $ad.value) {
          const count = Number($ad.value);
          $adultsDisplay.textContent = window.t('bookNow.adultCount', { count }) || `${count} adulte${count === 1 ? '' : 's'}`;
        }

        const selectedCheckIn = $in._flatpickr?.selectedDates?.[0] || null;
        const selectedCheckOut = $out._flatpickr?.selectedDates?.[0] || null;
        const checkInValue = toYmd(explicitCheckIn || $in.value || $in._flatpickr?.altInput?.value || $in._flatpickr?.input?.value);
        const checkOutValue = toYmd(explicitCheckOut || $out.value || $out._flatpickr?.altInput?.value || $out._flatpickr?.input?.value);
        const parseDisplayedDate = (dayElement, monthElement) => {
          const day = Number(dayElement?.textContent);
          const monthYear = monthElement?.textContent?.trim();
          if (!day || !monthYear) return null;
          const parsed = new Date(`${day} ${monthYear}`);
          return Number.isNaN(parsed.getTime()) ? null : parsed;
        };
        const checkInDate = selectedCheckIn ||
          (checkInValue ? parseYmd(checkInValue) : null) ||
          parseDisplayedDate($checkinDisplay, $checkinMonth);
        const checkOutDate = selectedCheckOut ||
          (checkOutValue ? parseYmd(checkOutValue) : null) ||
          parseDisplayedDate($checkoutDisplay, $checkoutMonth);
        const nights = checkInDate && checkOutDate
          ? Math.round((checkOutDate - checkInDate) / 86400000)
          : 0;

        document.querySelectorAll('.room-stay-summary').forEach((summary) => {
          if (nights <= 1) {
            summary.hidden = true;
            summary.textContent = '';
            return;
          }

          const details = summary.closest('.room-details');
          const nightlyRate = Number(details?.dataset.price || 0);
          const dateFormatter = new Intl.DateTimeFormat(document.documentElement.lang, { day: 'numeric', month: 'short', year: 'numeric' });
          const amountFormatter = new Intl.NumberFormat('fr-FR');
          summary.textContent = window.t('bookNow.staySummary', {
            from: dateFormatter.format(checkInDate),
            to: dateFormatter.format(checkOutDate),
            count: nights,
            total: amountFormatter.format(nightlyRate * nights)
          });
          summary.hidden = false;
        });
      }

      // Make cards clickable
      if ($checkinCard) {
        $checkinCard.setAttribute('tabindex', '0');
        $checkinCard.setAttribute('role', 'button');
        $checkinCard.setAttribute('aria-label', 'Choisir la date d’arrivée');
        $checkinCard.addEventListener('click', () => {
          if ($in._flatpickr) {
            $in._flatpickr.open();
          } else {
            $in.focus();
          }
        });
        $checkinCard.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            $in._flatpickr ? $in._flatpickr.open() : $in.focus();
          }
        });
      }

      if ($checkoutCard) {
        $checkoutCard.setAttribute('tabindex', '0');
        $checkoutCard.setAttribute('role', 'button');
        $checkoutCard.setAttribute('aria-label', 'Choisir la date de départ');
        $checkoutCard.addEventListener('click', () => {
          if ($out._flatpickr) {
            $out._flatpickr.open();
          } else {
            $out.focus();
          }
        });
        $checkoutCard.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            $out._flatpickr ? $out._flatpickr.open() : $out.focus();
          }
        });
      }

      if ($adultsCard) {
        $adultsCard.setAttribute('tabindex', '0');
        $adultsCard.setAttribute('role', 'button');
        $adultsCard.setAttribute('aria-haspopup', 'listbox');
        $adultsCard.setAttribute('aria-label', 'Choisir le nombre de voyageurs');

        const openAdultsPicker = () => {
          $ad.focus({ preventScroll: true });
          if (typeof $ad.showPicker === 'function') {
            $ad.showPicker();
          } else {
            $ad.click();
          }
        };

        $adultsCard.addEventListener('click', (e) => {
          if (!e.target.closest('.adults-steppers')) openAdultsPicker();
        });

        $adultsCard.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openAdultsPicker();
          }
        });
      }

      // Adults stepper functionality
      const $adultsSteppers = document.querySelectorAll('.adults-steppers .card-dropdown');
      if ($adultsSteppers.length >= 2) {
        const $upBtn = $adultsSteppers[0]; // First button (chevron-up)
        const $downBtn = $adultsSteppers[1]; // Second button (chevron-down)

        $upBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const currentValue = parseInt($ad.value) || 1;
          const maxValue = Math.max(...Array.from($ad.options).map((option) => Number(option.value) || 0));
          if (currentValue < maxValue) {
            $ad.value = currentValue + 1;
            $ad.dispatchEvent(new Event('change', { bubbles: true }));
            updateCardDisplays();
          }
        });

        $downBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const currentValue = parseInt($ad.value) || 1;
          const minValue = parseInt($ad.getAttribute('min')) || 1;
          if (currentValue > minValue) {
            $ad.value = currentValue - 1;
            $ad.dispatchEvent(new Event('change', { bubbles: true }));
            updateCardDisplays();
          }
        });
      }

      // 1) Flatpickr init using centralized helper
      let outPicker = null;
      let inPicker = null;
      if (window.initFlatpickrChad) {
        // Initialize checkout picker (no minDate initially)
        outPicker = !$out._flatpickr && window.initFlatpickrChad($out, {
          minDate: null // Will be set dynamically based on check-in
        });
        
        // Initialize check-in picker with onChange handler
        inPicker = !$in._flatpickr && window.initFlatpickrChad($in, {
          onChange(selected) {
            if (!selected[0]) return;
            const next = new Date(selected[0]);
            next.setDate(next.getDate() + 1);
            // set checkout minDate and clear invalid value
            const picker = $out._flatpickr;
            if (picker) {
              picker.set('minDate', next);
              const co = picker.selectedDates[0];
              if (co && co < next) picker.clear();
            }
          }
        });
      }
  
      // 2) Read URL params coming from Home/Availability
      const qp = {
        checkIn: toYmd(getParam('arrivalDate') || getParam('checkIn') || getParam('checkInDate')),
        checkOut: toYmd(getParam('departureDate') || getParam('checkOut') || getParam('checkOutDate')),
        adults: getParam('adults')
      };
  
      // 3) Fall back to storage, then defaults
      const stored = loadState();
      const defaults = getDefaultValues();
      const checkIn = qp.checkIn || stored.checkIn || defaults.checkIn;
      const checkOut = qp.checkOut || stored.checkOut || defaults.checkOut;
      const adults = qp.adults != null ? qp.adults : (stored.adults != null ? stored.adults : defaults.adults);
  
      // 4) Apply to inputs
      setInputValue($in, checkIn);
      // link minDate for checkout when we have a checkin
      if (checkIn && $out._flatpickr) {
        const min = parseYmd(checkIn);
        if (min) {
          const next = new Date(min);
          next.setDate(next.getDate() + 1);
          $out._flatpickr.set('minDate', next);
        }
      }
      setInputValue($out, checkOut);
      if ($ad && adults != null && adults !== '') {
        // Never keep a guest count that no room can hold
        const maxGuests = Math.max(...Array.from($ad.options).map((option) => Number(option.value) || 0));
        $ad.value = String(Math.min(Math.max(1, Number(adults) || 1), maxGuests));
        $ad.dispatchEvent(new Event('change', { bubbles: true }));
      }
  
      // 5) Persist for later pages
      saveState({ checkIn, checkOut, adults: getAdultsSafe($ad) });

      // 5.5) Update card displays after setting initial values
      updateCardDisplays(checkIn, checkOut);
      const refreshInitialStaySummary = () => updateCardDisplays(checkIn, checkOut);
      if (document.readyState === 'complete') {
        window.setTimeout(refreshInitialStaySummary, 0);
      } else {
        window.addEventListener('load', refreshInitialStaySummary, { once: true });
      }
      window.onLanguage(() => updateCardDisplays());

      // 6) Keep URL clean
      if (qp.checkIn || qp.checkOut || qp.adults != null) stripQuery();
  
      // 7) Wire changes → storage & keep minDate in sync (with debouncing)
      // Debounced save function to avoid excessive storage writes
      const debouncedSave = window.debounce ? window.debounce(() => {
        const ci = toYmd($in.value || $in._flatpickr?.input?.value);
        const co = toYmd($out.value || $out._flatpickr?.input?.value);
        const ad = getAdultsSafe($ad);
        saveState({ checkIn: ci, checkOut: co, adults: ad });
        if (typeof loadBookingSummary === 'function') loadBookingSummary();
      }, 300) : null;

      $in.addEventListener('change', () => {
        const v = toYmd($in.value || $in._flatpickr?.input?.value);
        // update checkout minDate on the fly
        if (v && $out._flatpickr) {
          const min = parseYmd(v);
          const next = new Date(min);
          next.setDate(next.getDate() + 1);
          $out._flatpickr.set('minDate', next);
        }
        updateCardDisplays();
        // Use debounced save if available, otherwise save immediately
        if (debouncedSave) {
          debouncedSave();
        } else {
          saveState({ checkIn: v, checkOut: toYmd($out.value || $out._flatpickr?.input?.value), adults: getAdultsSafe($ad) });
          if (typeof loadBookingSummary === 'function') loadBookingSummary();
        }
      });
      $out.addEventListener('change', () => {
        updateCardDisplays();
        if (debouncedSave) {
          debouncedSave();
        } else {
          const v = toYmd($out.value || $out._flatpickr?.input?.value);
          saveState({ checkIn: toYmd($in.value || $in._flatpickr?.input?.value), checkOut: v, adults: getAdultsSafe($ad) });
          if (typeof loadBookingSummary === 'function') loadBookingSummary();
        }
      });
      $ad.addEventListener('change', () => {
        updateCardDisplays();
        if (debouncedSave) {
          debouncedSave();
        } else {
          saveState({ checkIn: toYmd($in.value || $in._flatpickr?.input?.value), checkOut: toYmd($out.value || $out._flatpickr?.input?.value), adults: getAdultsSafe($ad) });
          if (typeof loadBookingSummary === 'function') loadBookingSummary();
        }
      });
  
      // 8) Optional: handle the search form on BookNow (if you show availability ping)
      if ($form) {
        $form.addEventListener('submit', (e) => {
          e.preventDefault();
          const ci = toYmd($in.value || $in._flatpickr?.input?.value);
          const co = toYmd($out.value || $out._flatpickr?.input?.value);
          const g  = getAdultsSafe($ad);
  
          if (!ci || !co || !g) {
            alert(window.t('bookNow.alertDates'));
            return;
          }
          const ciDt = parseYmd(ci), coDt = parseYmd(co);
          if (!ciDt || !coDt || coDt <= ciDt) {
            alert(window.t('bookNow.alertOrder'));
            return;
          }
          // Persist latest (so GuestDetails/Confirmation can read)
          saveState({ checkIn: ci, checkOut: co, adults: g });
          
          // Track availability check
          if (window.trackEvent) {
            window.trackEvent('Booking', 'Check Availability', `${ci} to ${co}, ${g} guests`);
          }
          
          // Reload page with search parameters to show real-time availability
          const params = new URLSearchParams({
            checkIn: ci,
            checkOut: co,
            adults: g
          });
          window.location.href = `/BookNow?${params.toString()}`;
        });
      }
  
      // 9) BOOK NOW buttons → save chosen room + current dates, go to GuestDetails
      document.querySelectorAll('.book-now-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          
          // CRITICAL FIX: Make availability check MANDATORY
          const hasAvailability = btn.getAttribute('data-has-availability');
          if (hasAvailability === 'false') {
            // Block booking and show clear error message
            const alertMessage = `⚠️ ${i18next.t('bookNow.alertAvailability')}\n\n${i18next.t('bookNow.alertInstruction')}`;
            alert(alertMessage);
            
            // Scroll to the search form
            const searchForm = document.getElementById('searchForm');
            if (searchForm) {
              searchForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
              // Highlight the search button
              const searchBtn = searchForm.querySelector('button[type="submit"]');
              if (searchBtn) {
                searchBtn.style.animation = 'pulse 1s ease-in-out 3';
              }
            }
            
            return; // BLOCK the booking process
          }
  
          const ci = toYmd($in.value || $in._flatpickr?.input?.value);
          const co = toYmd($out.value || $out._flatpickr?.input?.value);
          const g  = getAdultsSafe($ad);
  
          if (!ci || !co || !g) {
            alert(window.t('bookNow.alertDates'));
            return;
          }
          const ciDt = parseYmd(ci), coDt = parseYmd(co);
          if (!ciDt || !coDt || coDt <= ciDt) {
            alert(window.t('bookNow.alertOrder'));
            return;
          }
  
          // room details
          const card = btn.closest('.room-details') || btn.closest('.room-card') || btn.closest('.col-md-6');
          const roomType =
            btn.getAttribute('data-room-label') ||
            card?.querySelector('h2,h3')?.textContent?.trim() ||
            card?.querySelector('h2')?.textContent?.trim() ||
            'Standard Room';

          // Get roomTypeId from button's data attribute
          const roomTypeId = btn.getAttribute('data-room-type-id') || 
                            card?.getAttribute('data-room-type-id');

          let price = 0;
          const priceText =
            card?.querySelector('.price')?.textContent ||
            card?.textContent?.match(/(\d+[,\s]*\d*)\s*FCFA/i)?.[1] ||
            '0';
          price = parseFloat(String(priceText).replace(/[^\d.]/g, '')) || 0;

          // save flow state for next page
          const bookingDetails = { 
            roomType,
            roomTypeId: roomTypeId ? parseInt(roomTypeId) : null,  
            checkInDate: ci,  
            checkOutDate: co, 
            guests: g, 
            price 
          };
          // Save booking details to localStorage for other pages to access
          try {
            sessionStorage.setItem('bookingDetails', JSON.stringify(bookingDetails));
          } catch (e) {
            console.error('Failed to save booking details', e);
          }
          
          saveState({ checkIn: ci, checkOut: co, adults: g });

          // Track room selection
          if (window.trackBookingStep) {
            const nights = nightsBetween(ci, co);
            window.trackBookingStep('Room Selected', { roomType, price, nights });
          }

          // go to guest details
          window.location.href = '/GuestDetails';
        });
      });
      document.querySelectorAll('.check-availability-room-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const searchForm = document.getElementById('searchForm');
          searchForm?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          $in?._flatpickr?.open();
        });
      });
      window.handleSortChange = function(sortValue) {
        const roomContainers = Array.from(document.querySelectorAll('.room-container'));
        const parent = roomContainers[0]?.parentNode;
        
        if (!parent || roomContainers.length === 0) return;

        // Sort rooms based on selected criteria
        roomContainers.sort((a, b) => {
          const roomA = a.querySelector('.room-details');
          const roomB = b.querySelector('.room-details');
          
          switch (sortValue) {
            case 'price-asc':
              const priceA = parseFloat(roomA.dataset.price || roomA.textContent.match(/(\d+[,\s]*\d*)\s*FCFA/i)?.[1]?.replace(/[^\d.]/g, '') || '0');
              const priceB = parseFloat(roomB.dataset.price || roomB.textContent.match(/(\d+[,\s]*\d*)\s*FCFA/i)?.[1]?.replace(/[^\d.]/g, '') || '0');
              return priceA - priceB;
              
            case 'price-desc':
              const priceA2 = parseFloat(roomA.dataset.price || roomA.textContent.match(/(\d+[,\s]*\d*)\s*FCFA/i)?.[1]?.replace(/[^\d.]/g, '') || '0');
              const priceB2 = parseFloat(roomB.dataset.price || roomB.textContent.match(/(\d+[,\s]*\d*)\s*FCFA/i)?.[1]?.replace(/[^\d.]/g, '') || '0');
              return priceB2 - priceA2;
              
            case 'availability':
              return Number(b.dataset.available || 0) - Number(a.dataset.available || 0);
              
            default: // 'default'
              // Keep original order - could use data-original-index if needed
              return 0;
          }
        });

        // Re-append sorted rooms to parent
        roomContainers.forEach(container => parent.appendChild(container));
      };

      // Room Card Image Carousel Navigation
      const roomCardCarousels = document.querySelectorAll('.room-card-carousel');
      
      // Define available images for each room
      const availableRoomImages = [
        '/images/rooms/Standard/room2.jpg',
        '/images/rooms/Standard/room1.jpg',
        '/images/rooms/Standard/room3.jpg',
        '/images/rooms/Standard/room4.jpg',
        '/images/rooms/Deluxe/room.jpg',
        '/images/rooms/Deluxe/room1.jpg',
        '/images/rooms/Deluxe/room2.jpg',
        '/images/rooms/Deluxe/room3.jpg'
      ];
      
      const defaultModalImages = [
        '/images/rooms/Standard/room2.jpg',
        '/images/rooms/Standard/room1.jpg',
        '/images/rooms/Standard/room3.jpg',
        '/images/rooms/Standard/room4.jpg',
        '/images/rooms/Deluxe/room.jpg',
        '/images/rooms/Deluxe/room1.jpg'
      ];

      const deluxeModalImages = [
        '/images/rooms/Deluxe/room.jpg',
        '/images/rooms/Deluxe/room1.jpg',
        '/images/rooms/Deluxe/room2.jpg',
        '/images/rooms/Deluxe/room3.jpg',
        '/images/rooms/Deluxe/room4.jpg',
        '/images/rooms/Deluxe/room5.jpg',
        '/images/rooms/Deluxe/room6.jpg'
      ];

      const standardModalImages = [
        '/images/rooms/Standard/room1.jpg',
        '/images/rooms/Standard/room2.jpg',
        '/images/rooms/Standard/room3.jpg',
        '/images/rooms/Standard/room4.jpg'
      ];

      roomCardCarousels.forEach(carousel => {
        const img = carousel.querySelector('img');
        const prevBtn = carousel.querySelector('.room-card-prev');
        const nextBtn = carousel.querySelector('.room-card-next');
        let currentImageIndex = 0;

        const updateDots = () => {
          carousel.querySelectorAll('.carousel-dots span').forEach((dot, index) => {
            dot.classList.toggle('active', index === currentImageIndex % 4);
          });
        };
        
        // Get images from data attribute (actual room images from backend)
        let roomImages = [];
        try {
          const imagesData = carousel.getAttribute('data-images');
          if (imagesData) {
            roomImages = JSON.parse(imagesData);
          }
        } catch (e) {
          console.error('Error parsing room images:', e);
        }
        
        // Fallback to default images if no images available
        if (!roomImages || roomImages.length === 0) {
          const roomId = carousel.getAttribute('data-room-id');
          const startIdx = parseInt(roomId) % availableRoomImages.length;
          roomImages = [
            availableRoomImages[startIdx],
            availableRoomImages[(startIdx + 1) % availableRoomImages.length],
            availableRoomImages[(startIdx + 2) % availableRoomImages.length],
            availableRoomImages[(startIdx + 3) % availableRoomImages.length]
          ];
        }
        
        if (prevBtn && nextBtn && img) {
          prevBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            currentImageIndex = (currentImageIndex - 1 + roomImages.length) % roomImages.length;
            updateDots();
            img.style.opacity = '0.7';
            setTimeout(() => {
              img.src = roomImages[currentImageIndex];
              img.style.opacity = '1';
            }, 150);
          });
          
          nextBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            currentImageIndex = (currentImageIndex + 1) % roomImages.length;
            updateDots();
            img.style.opacity = '0.7';
            setTimeout(() => {
              img.src = roomImages[currentImageIndex];
              img.style.opacity = '1';
            }, 150);
          });

          // Make image clickable to open more details modal
          img.addEventListener('click', (e) => {
            // Find the corresponding "More details" link and trigger it
            const roomContainer = carousel.closest('.room-container');
            const moreDetailsLink = roomContainer?.querySelector('.more-details-link');
            if (moreDetailsLink) {
              moreDetailsLink.click();
            }
          });
          
          // Add cursor pointer to image
          img.style.cursor = 'pointer';
        }
      });

      // Room Details Modal Functionality
      const roomModal = document.getElementById('roomDetailsModal');
      const moreDetailsLinks = document.querySelectorAll('.more-details-link');
      
      if (roomModal && moreDetailsLinks.length > 0) {
        const bsModal = new bootstrap.Modal(roomModal);
        
        moreDetailsLinks.forEach(link => {
          link.addEventListener('click', (e) => {
            e.preventDefault();

            // Get room data from link attributes
            const roomName = link.getAttribute('data-room-name');
            const capacity = link.getAttribute('data-capacity');
            const equipment = JSON.parse(link.getAttribute('data-equipment') || '[]');
            const amenities = JSON.parse(link.getAttribute('data-amenities') || '[]');
            const price = link.getAttribute('data-price');
            const imageNum = link.getAttribute('data-image-num');

            // Determine images for modal
            let roomImages = [];
            const roomContainer = link.closest('.room-container');
            const carouselEl = roomContainer?.querySelector('.room-image');

            if (carouselEl) {
              try {
                const imagesAttr = carouselEl.getAttribute('data-images');
                if (imagesAttr) {
                  roomImages = JSON.parse(imagesAttr);
                }
              } catch (err) {
                console.error('Error parsing room images for modal:', err);
              }
            }

            if (!roomImages || roomImages.length === 0) {
              const normalizedName = roomName?.trim().toLowerCase();
              if (normalizedName === 'deluxe single') {
                roomImages = deluxeModalImages;
              } else if (normalizedName === 'standard single') {
                roomImages = standardModalImages;
              } else {
                roomImages = defaultModalImages;
              }
            }

            document.getElementById('modalRoomName').textContent = window.roomDisplayName(roomName);

            const capacityText = document.getElementById('modalRoomCapacity');
            capacityText.setAttribute('data-i18n-count', capacity);
            capacityText.textContent = window.t('bookNow.capacity', { count: Number(capacity) });

            // Populate carousel with images (show all available)
            const carouselInner = document.getElementById('carouselImages');
            carouselInner.innerHTML = '';

            // Ensure we have unique, truthy image URLs
            const uniqueImages = Array.from(new Set((roomImages || []).filter(Boolean)));

            // Fallback safety in case parsing produced nothing
            if (uniqueImages.length === 0) {
              uniqueImages.push(...defaultModalImages);
            }

            uniqueImages.forEach((img, index) => {
              const carouselItem = document.createElement('div');
              carouselItem.className = `carousel-item ${index === 0 ? 'active' : ''}`;
              const image = document.createElement('img');
              const candidate = String(img);
              image.src = candidate.startsWith('/') || candidate.startsWith('https://') ? candidate : '/images/rooms/Standard/room2.jpg';
              image.className = 'd-block w-100';
              image.alt = window.roomDisplayName(roomName);
              carouselItem.appendChild(image);
              carouselInner.appendChild(carouselItem);
            });

            
            // Populate equipment list (Chambre)
            const equipmentList = document.getElementById('modalEquipmentList');
            if (equipmentList) {
              equipmentList.replaceChildren();
              const entries = equipment.length > 0 ? equipment.map(amenityName) : [window.t('roomModal.none')];
              entries.forEach(item => {
                const li = document.createElement('li');
                li.textContent = item;
                if (!equipment.length) li.className = 'text-muted fst-italic';
                equipmentList.appendChild(li);
              });
            }

            // Populate amenities list (Toilettes)
            const amenitiesList = document.getElementById('modalAmenitiesList');
            if (amenitiesList) {
              amenitiesList.replaceChildren();
              const entries = amenities.length > 0 ? amenities.map(amenityName) : [window.t('roomModal.none')];
              entries.forEach(item => {
                const li = document.createElement('li');
                li.textContent = item;
                if (!amenities.length) li.className = 'text-muted fst-italic';
                amenitiesList.appendChild(li);
              });
            }

            // Show the modal
            bsModal.show();

            // Track modal view
            if (window.trackEvent) {
              window.trackEvent('Room Details', 'View Modal', roomName);
            }
          });
        });
      }
    });
  })();
