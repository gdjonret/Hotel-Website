// Texts of the "Getting here" and "FAQ" pages. Only facts already stated elsewhere on the site.
const maps = 'https://www.google.com/maps?cid=6914170669896923757';
const phone = 'tel:+23566425169';

module.exports = {
  acces: {
    fr: {
      title: 'Venir', accent: "à l’hôtel", subtitle: "Quartier Dembé, à N’Djamena",
      actions: [["Voir l’itinéraire", maps], ['Appeler le +235 66 42 51 69', phone]],
      sections: [
        { title: 'Adresse', text: ["Hôtel Le Process, quartier Dembé, BP 4553, N’Djamena, Tchad.", "L’itinéraire Google Maps mène directement à l’hôtel. Pour un taxi, indiquez « Hôtel Le Process, quartier Dembé »."] },
        { title: "Depuis l’aéroport", text: ["L’hôtel est à environ 7 km à vol d’oiseau de l’aéroport international de N’Djamena.", "L’hôtel n’organise pas de transfert depuis l’aéroport : prévoyez votre trajet, par exemple en taxi."] },
        { title: 'Votre arrivée', text: ["La réception est ouverte 24h/24. Les chambres sont prêtes à partir de 12h00.", "Pensez à apporter une pièce d’identité valide."] }
      ]
    },
    en: {
      title: 'Getting', accent: 'here', subtitle: "Dembé district, N’Djamena",
      actions: [['Open in Google Maps', maps], ['Call +235 66 42 51 69', phone]],
      sections: [
        { title: 'Address', text: ["Hôtel Le Process, Quartier Dembé, BP 4553, N’Djamena, Chad.", 'The Google Maps directions lead straight to the hotel. For a taxi, say "Hôtel Le Process, quartier Dembé".'] },
        { title: 'From the airport', text: ["The hotel is about 7 km in a straight line from N’Djamena International Airport.", 'The hotel does not arrange airport transfers, so please plan your own way here, for example by taxi.'] },
        { title: 'Your arrival', text: ['Reception is open 24 hours a day. Rooms are ready from 12:00 noon.', 'Please bring a valid ID.'] }
      ]
    }
  },
  faq: {
    fr: {
      title: 'Questions', accent: 'fréquentes', subtitle: "L’essentiel avant votre séjour",
      actions: [['Réserver une chambre', '/BookNow'], ['Nous écrire', '/contact']],
      sections: [
        { title: "Combien d’étoiles a l’hôtel ?", text: ["L’Hôtel Le Process est un hôtel 4 étoiles."] },
        { title: 'Quel est le prix d’une chambre ?', text: ['La Chambre Standard est à 20 000 FCFA la nuit et la Chambre Deluxe à 25 000 FCFA la nuit. Le prix de votre séjour est affiché avant la confirmation.'] },
        { title: "Où se trouve l’hôtel ?", text: ["L’hôtel est au quartier Dembé, à N’Djamena, la capitale du Tchad."], link: ["Voir l’adresse et l’itinéraire", '/acces'] },
        { title: 'Comment réserver directement ?', text: ["Choisissez vos dates et votre chambre, puis indiquez vos coordonnées. Vous ne payez rien en ligne. Vous pouvez aussi appeler le +235 66 42 51 69."], link: ['Choisir mes dates', '/BookNow'] },
        { title: "Qu’y a-t-il dans les chambres ?", text: ["Toutes les chambres ont la climatisation, le Wi-Fi gratuit, une télévision, un bureau et l’eau chaude. Les serviettes, les draps et le savon sont fournis."] },
        { title: "À quelle heure se font l’arrivée et le départ ?", text: ["L’arrivée se fait à partir de 12h00 et le départ avant 12h00. La réception est ouverte 24h/24."] },
        { title: 'Comment payer ?', text: ["Vous payez à l’arrivée, en espèces ou par carte. Le site ne demande jamais de numéro de carte bancaire."] },
        { title: 'Le Wi-Fi est-il gratuit ?', text: ["Oui, le Wi-Fi est gratuit pour les clients de l’hôtel."] },
        { title: 'Combien de personnes par chambre ?', text: ['Deux personnes au maximum par chambre. Pour un groupe, réservez plusieurs chambres ou appelez-nous.'] },
        { title: 'Y a-t-il un restaurant ?', text: ['Oui. Petit-déjeuner de 6h30 à 10h30, déjeuner de 12h00 à 15h00 et dîner de 18h30 à 22h30.'], link: ['Voir la carte', '/restaurant-bar'] },
        { title: "Proposez-vous un transfert depuis l’aéroport ?", text: ["Non, l’hôtel n’organise pas de transfert. Il est à environ 7 km de l’aéroport à vol d’oiseau : prévoyez votre trajet, par exemple en taxi."], link: ["Comment venir à l’hôtel", '/acces'] }
      ]
    },
    en: {
      title: 'Frequent', accent: 'questions', subtitle: 'What to know before your stay',
      actions: [['Book a room', '/BookNow'], ['Write to us', '/contact']],
      sections: [
        { title: 'How many stars does the hotel have?', text: ['Hôtel Le Process is a 4-star hotel.'] },
        { title: 'How much is a room?', text: ['The Standard Room is 20,000 FCFA a night and the Deluxe Room is 25,000 FCFA a night. The price of your stay is shown before you confirm.'] },
        { title: 'Where is the hotel?', text: ['The hotel is in the Dembé district of N’Djamena, the capital of Chad.'], link: ['See the address and directions', '/acces'] },
        { title: 'How do I book directly?', text: ['Choose your dates and your room, then enter your details. You pay nothing online. You can also call +235 66 42 51 69.'], link: ['Choose my dates', '/BookNow'] },
        { title: 'What is in the rooms?', text: ['Every room has air conditioning, free Wi-Fi, a television, a work desk and hot water. Towels, bed linen and soap are provided.'] },
        { title: 'What time are check-in and check-out?', text: ['Check-in is from 12:00 noon and check-out is by 12:00 noon. Reception is open 24 hours a day.'] },
        { title: 'How do I pay?', text: ['You pay on arrival, in cash or by card. The website never asks for a card number.'] },
        { title: 'Is Wi-Fi free?', text: ['Yes, Wi-Fi is free for hotel guests.'] },
        { title: 'How many people can stay in a room?', text: ['Two people at most. For a group, book several rooms or call us.'] },
        { title: 'Is there a restaurant?', text: ['Yes. Breakfast from 6:30 to 10:30, lunch from 12:00 to 15:00 and dinner from 18:30 to 22:30.'], link: ['See the menu', '/restaurant-bar'] },
        { title: 'Do you offer airport transfers?', text: ['No, the hotel does not arrange transfers. It is about 7 km from the airport in a straight line, so please plan your own way here, for example by taxi.'], link: ['Getting here', '/acces'] }
      ]
    }
  }
};
