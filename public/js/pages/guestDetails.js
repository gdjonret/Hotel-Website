// Booking step 1: the guest's details
document.addEventListener('DOMContentLoaded', () => {
  if (!window.requireBookingState()) return;
  window.trackPageView?.('Guest Details');
  window.trackBookingStep?.('Guest Details Page');

  const form = document.getElementById('guestDetailsForm');
  const fields = ['firstName', 'lastName', 'email', 'phone', 'country', 'city', 'zip', 'specialRequests']
    .map((id) => document.getElementById(id));

  const showStay = () => window.showStayCard(window.getBookingDetails());
  showStay();
  window.onLanguage(showStay);

  // Coming back from the next step: put the answers back
  const saved = window.readSavedJson('guestDetails');
  if (saved) {
    fields.forEach((field) => { field.value = saved[field.id] || ''; });
    // Country options load later; i18n-client restores this value once they exist
    document.getElementById('country').dataset.value = saved.country || '';
  }

  function errorKey(field) {
    const value = field.value.trim();
    if (!value) return field.required ? 'guestDetails.errors.required' : null;
    if (field.id === 'email' && !window.isValidEmail(value)) return 'guestDetails.errors.email';
    if (field.id === 'phone' && !window.isValidPhone(value)) return 'guestDetails.errors.phone';
    return null;
  }

  function showError(field, key) {
    const id = `${field.id}Error`;
    document.getElementById(id)?.remove();
    field.toggleAttribute('aria-invalid', Boolean(key));
    field.removeAttribute('aria-describedby');
    if (!key) return;
    const message = document.createElement('p');
    message.id = id;
    message.className = 'stay-field__error';
    message.setAttribute('data-i18n', key);
    message.textContent = window.t(key);
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', id);
    field.after(message);
  }

  // Drop a field's error as soon as the guest corrects it
  form.addEventListener('input', ({ target }) => {
    if (target.hasAttribute('aria-invalid') && !errorKey(target)) showError(target, null);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    fields.forEach((field) => showError(field, errorKey(field)));
    const firstError = form.querySelector('[aria-invalid]');
    if (firstError) {
      firstError.focus({ preventScroll: true });
      firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const guest = Object.fromEntries(fields.map((field) => [field.id, field.value.trim()]));
    guest.email = guest.email.toLowerCase();
    sessionStorage.setItem('guestDetails', JSON.stringify(guest));
    window.trackBookingStep?.('Guest Details Completed');
    window.location.href = '/Checkout';
  });
});
