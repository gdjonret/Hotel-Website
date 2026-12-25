// Restaurant menu: show one section at a time, chosen with the buttons above it.
(function () {
  'use strict';

  const group = document.querySelector('.rb-tabs');
  if (!group) return;
  const buttons = Array.from(group.querySelectorAll('.rb-tab'));

  function show(id) {
    buttons.forEach((button) => {
      const selected = button.getAttribute('aria-controls') === id;
      button.setAttribute('aria-pressed', String(selected));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    });
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => show(button.getAttribute('aria-controls')));
  });

  // A link such as /restaurant-bar#vins opens that section
  const linked = buttons.find((button) => `#${button.getAttribute('aria-controls')}` === window.location.hash);
  show((linked || buttons[0]).getAttribute('aria-controls'));
  group.hidden = false;
})();
