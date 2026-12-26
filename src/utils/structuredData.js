// Facts about the hotel for search engines (schema.org). Keep them equal to what the pages say.
const PHONE = '+23566425169';
const MAP = 'https://www.google.com/maps?cid=6914170669896923757';

function hotel(site, lang) {
  return {
    '@type': 'Hotel',
    '@id': `${site}/#hotel`,
    name: 'Hôtel Le Process',
    alternateName: 'Hotel Le Process',
    url: lang === 'en' ? `${site}/en` : `${site}/`,
    description: lang === 'en'
      ? "4-star hotel in the Dembé district of N'Djamena, Chad, with air-conditioned rooms, free Wi-Fi, a restaurant and 24-hour reception."
      : "Hôtel 4 étoiles du quartier Dembé à N'Djamena, au Tchad : chambres climatisées, Wi-Fi gratuit, restaurant et réception 24h/24.",
    image: ['/images/hotel-share.jpg', '/images/rooms/Deluxe/room.jpg', '/images/rooms/Standard/room2.jpg'].map(path => site + path),
    telephone: PHONE,
    contactPoint: [PHONE, '+23568100796'].map(telephone => ({ '@type': 'ContactPoint', telephone, contactType: 'reservations' })),
    email: 'hotelleprocess@gmail.com',
    priceRange: '20 000 – 25 000 FCFA',
    currenciesAccepted: 'XAF',
    starRating: { '@type': 'Rating', ratingValue: 4 },
    paymentAccepted: lang === 'en' ? 'Cash, card' : 'Espèces, carte bancaire',
    checkinTime: '12:00',
    checkoutTime: '12:00',
    address: { '@type': 'PostalAddress', streetAddress: 'Quartier Dembé', postOfficeBoxNumber: '4553', addressLocality: "N'Djamena", addressCountry: 'TD' },
    // Position of the hotel's own Google Maps listing
    geo: { '@type': 'GeoCoordinates', latitude: 12.1063747, longitude: 15.0953248 },
    hasMap: MAP,
    sameAs: ['https://www.airbnb.com/rooms/23313019', 'https://www.tripadvisor.com/Hotel_Review-g293779-d9867535-Reviews-Hotel_Le_Process-N_Djamena.html'],
    amenityFeature: (lang === 'en'
      ? ['Free Wi-Fi', 'Air conditioning', '24-hour reception', 'Restaurant', 'Bar', 'Television', 'Hot water']
      : ['Wi-Fi gratuit', 'Climatisation', 'Réception 24h/24', 'Restaurant', 'Bar', 'Télévision', 'Eau chaude']
    ).map(name => ({ '@type': 'LocationFeatureSpecification', name, value: true })),
    containsPlace: [['standard', 'Chambre Standard', 'Standard Room'], ['deluxe', 'Chambre Deluxe', 'Deluxe Room']].map(([kind, fr, en]) => ({
      '@type': 'HotelRoom', '@id': `${site}/#${kind}`, name: lang === 'en' ? en : fr, url: `${site}${lang === 'en' ? '/en/rooms/' : '/chambres/'}${kind}`
    })),
    potentialAction: {
      '@type': 'ReserveAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${site}${lang === 'en' ? '/en' : ''}/BookNow`, inLanguage: lang },
      result: { '@type': 'LodgingReservation', name: lang === 'en' ? 'Book a room' : 'Réserver une chambre' }
    }
  };
}

const website = site => ({
  '@type': 'WebSite', '@id': `${site}/#website`, name: 'Hôtel Le Process', alternateName: 'Hotel Le Process',
  url: `${site}/`, inLanguage: ['fr', 'en'], publisher: { '@id': `${site}/#hotel` }
});

function breadcrumb(home, name, url) {
  return { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Hôtel Le Process', item: home },
    { '@type': 'ListItem', position: 2, name, item: url }
  ] };
}

function room({ site, kind, url, name, description, photos, amenities, price, capacity }) {
  return {
    '@type': ['HotelRoom', 'Product'], '@id': `${site}/#${kind}`, name, description, url,
    image: photos.map(path => site + path),
    occupancy: { '@type': 'QuantitativeValue', maxValue: capacity },
    ...(amenities.length && { amenityFeature: amenities.map(item => ({ '@type': 'LocationFeatureSpecification', name: item, value: true })) }),
    containedInPlace: { '@id': `${site}/#hotel` },
    ...(price && { offers: {
      '@type': 'Offer', url, price, priceCurrency: 'XAF', availability: 'https://schema.org/InStock',
      priceSpecification: { '@type': 'UnitPriceSpecification', price, priceCurrency: 'XAF', unitCode: 'DAY' }
    } })
  };
}

// sections: [{ title, items: [{ name, price: '5 000 F' }] }]
function restaurant({ site, url, sections }) {
  const amount = price => (/^[\d\s.,]+F$/.test(price) ? Number(price.replace(/\D/g, '')) : null);
  return {
    '@type': 'Restaurant', '@id': `${site}/#restaurant`, name: 'Restaurant & Bar – Hôtel Le Process', url,
    image: `${site}/images/hotel-share.jpg`, telephone: PHONE, servesCuisine: ['Tchadienne', 'Africaine', 'Grillades'],
    priceRange: '1 000 – 10 000 FCFA', acceptsReservations: true, address: hotel(site, 'fr').address, geo: hotel(site, 'fr').geo, hasMap: MAP,
    openingHoursSpecification: [['06:30', '10:30'], ['12:00', '15:00'], ['18:30', '22:30']].map(([opens, closes]) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens, closes
    })),
    hasMenu: { '@type': 'Menu', url, hasMenuSection: sections.map(section => ({
      '@type': 'MenuSection', name: section.title,
      hasMenuItem: section.items.map(item => ({
        '@type': 'MenuItem', name: item.name,
        ...(amount(item.price) && { offers: { '@type': 'Offer', price: amount(item.price), priceCurrency: 'XAF' } })
      }))
    })) }
  };
}

const faq = sections => ({ '@type': 'FAQPage', mainEntity: sections.map(({ title, text }) => ({
  '@type': 'Question', name: title, acceptedAnswer: { '@type': 'Answer', text: text.join(' ') }
})) });

// Safe inside a <script> element
const toJson = items => JSON.stringify({ '@context': 'https://schema.org', '@graph': items }).replace(/</g, '\\u003c');

module.exports = { hotel, website, breadcrumb, room, restaurant, faq, toJson };
