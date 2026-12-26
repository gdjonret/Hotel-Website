const express = require('express');
const axios = require('axios');
const router = express.Router();
const { generateSitemap } = require('../utils/sitemap');
const env = require('../utils/env');
const { getRoomTypes } = require('../services/roomTypes');
const info = require('../content/info');

function requireAdmin(req, res, next) {
    if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD) {
        return res.status(404).render('pages/not-found');
    }
    const header = req.get('authorization') || '';
    const encoded = header.startsWith('Basic ') ? header.slice(6) : '';
    let credentials = '';
    try { credentials = Buffer.from(encoded, 'base64').toString('utf8'); } catch (_) {}
    const separator = credentials.indexOf(':');
    const username = separator >= 0 ? credentials.slice(0, separator) : '';
    const password = separator >= 0 ? credentials.slice(separator + 1) : '';
    if (username !== env.ADMIN_USERNAME || password !== env.ADMIN_PASSWORD) {
        res.set('WWW-Authenticate', 'Basic realm="Hotel administration", charset="UTF-8"');
        return res.status(401).send('Authentication required');
    }
    next();
}

// Index page route
router.get("/", (req, res) => {
    res.render("pages/index");
});

// BookNow page route
router.get("/BookNow", async (req, res) => {
    try {
        // Set default values for fresh page loads (Chad timezone)
        const dates = require('../utils/dates');
        const todayChad = dates.getTodayString(); // Get today in Chad timezone
        const tomorrowChad = dates.addDays(todayChad, 1); // Tomorrow in Chad timezone
        
        const defaultCheckIn = todayChad; // YYYY-MM-DD in Chad time
        const defaultCheckOut = tomorrowChad; // YYYY-MM-DD in Chad time
        const defaultGuests = 1;
        
        const backendUrl = process.env.BACKEND_URL || 'http://localhost:8080';
        
        // Check if availability search parameters are provided
        const checkIn = req.query.checkIn;
        const checkOut = req.query.checkOut;
        const adults = req.query.adults;
        
        const response = await axios.get(`${backendUrl}/api/public/room-types`, { timeout: env.PAGE_DATA_TIMEOUT });
        let roomTypes = response.data;
        let hasAvailabilityData = false;

        // The room the guest chose on another page comes first
        const wanted = String(req.query.room || '').toLowerCase();
        const isWanted = room => wanted !== '' && String(room.name).toLowerCase().includes(wanted);
        roomTypes = [...roomTypes].sort((a, b) => isWanted(b) - isWanted(a));

        // No room holds more than this, so searching for more guests can never succeed.
        const maxGuests = Math.max(1, ...roomTypes.map(room => Number(room.capacity) || 0));
        const guestLimitExceeded = Number(adults) > maxGuests;

        if (checkIn && checkOut && adults) {
            try {
                const availabilityResponse = await axios.get(
                    `${backendUrl}/api/public/availability`,
                    { params: { checkIn, checkOut, adults: guestLimitExceeded ? maxGuests : adults }, timeout: env.PAGE_DATA_TIMEOUT }
                );
                hasAvailabilityData = true;
                roomTypes = roomTypes.map(roomType => {
                    const availData = availabilityResponse.data.find(a => a.roomType === roomType.name);
                    return {
                        ...roomType,
                        available: availData ? availData.available : 0,
                        hasAvailability: !!availData && availData.available > 0
                    };
                });
            } catch (error) {
                // Fall back to showing all room types without availability
                console.error('Error fetching availability:', error.message);
            }
        }

        res.render("pages/BookNow", {
            defaultCheckIn,
            defaultCheckOut,
            defaultGuests,
            maxGuests,
            guestLimitExceeded,
            roomTypes,
            hasAvailabilityData,
            searchParams: { checkIn, checkOut, adults }
        });
    } catch (error) {
        console.error('Error in BookNow route:', error.message);
        // Render with empty room types and error message (Chad timezone)
        const dates = require('../utils/dates');
        const todayChad = dates.getTodayString();
        const tomorrowChad = dates.addDays(todayChad, 1);
        
        res.render("pages/BookNow", {
            defaultCheckIn: todayChad,
            defaultCheckOut: tomorrowChad,
            defaultGuests: 1,
            maxGuests: 2,
            guestLimitExceeded: false,
            roomTypes: [],
            hasAvailabilityData: false,
            searchParams: {}
        });
    }
});

// Lowest price and guest limit for the homepage booking bar
router.get("/api/stay-options", async (req, res) => {
    try {
        const { data } = await axios.get(`${env.BACKEND_URL}/api/public/room-types`, { timeout: env.PAGE_DATA_TIMEOUT });
        const rates = data.map(room => Number(room.baseRate)).filter(rate => rate > 0);
        res.set('Cache-Control', 'public, max-age=300');
        res.json({
            maxGuests: Math.max(1, ...data.map(room => Number(room.capacity) || 0)),
            fromRate: rates.length ? Math.min(...rates) : 0,
            rates: Object.fromEntries(Object.keys(roomPhotos).map(kind => [kind, Number(data.find(room => String(room.name).toLowerCase().includes(kind))?.baseRate) || 0]))
        });
    } catch (error) {
        console.error('Error loading stay options:', error.message);
        res.status(503).json({ error: 'Room data unavailable' });
    }
});

// GuestDetails page route
router.get("/GuestDetails", (req, res) => { 
    res.render("pages/GuestDetails");
});

// Checkout page route
router.get("/Checkout", (req, res) => { 
    res.render("pages/Checkout");
});

// Confirmation page route
router.get("/confirmation", (req, res) => {
    res.render("pages/confirmation");
});

// Discover Chad page route
router.get("/discover-chad", (req, res) => {
    res.render("pages/discover-chad");
});

// Restaurant & Bar page route
router.get("/restaurant-bar", (req, res) => {
    res.render("pages/restaurant-bar");
});

// One page per room, with its photos and current price
const roomPhotos = {
    standard: ['room3', 'room2', 'room1', 'room4'].map(name => `/images/rooms/Standard/${name}.jpg`),
    // room5.jpg is left out: it is a collage of the others
    deluxe: ['room3', 'room2', 'room', 'room6', 'room4', 'room1'].map(name => `/images/rooms/Deluxe/${name}.jpg`)
};
for (const kind of Object.keys(roomPhotos)) {
    router.get(`/chambres/${kind}`, async (req, res) => {
        const room = (await getRoomTypes()).find(type => String(type.name).toLowerCase().includes(kind));
        res.render("pages/room", { kind, photos: roomPhotos[kind], price: Number(room?.baseRate) || null, capacity: Number(room?.capacity) || 2 });
    });
}

// Information pages
router.get("/acces", (req, res) => {
    res.render("pages/info", { page: info.acces[res.locals.lang], isFaq: false });
});
router.get("/questions-frequentes", (req, res) => {
    res.render("pages/info", { page: info.faq[res.locals.lang], isFaq: true });
});

// Contact page route
router.get("/contact", (req, res) => {
    // "Reserve a table" opens the form with that subject already chosen
    const values = req.query.subject === 'table' ? { subject: 'Réserver une table au restaurant' } : {};
    res.render("pages/contact", { values });
});

// Contact form submission handler
router.post("/contact", async (req, res) => {
    const { name, email, subject, message, website, recaptchaToken, form_timestamp } = req.body;
    // The guest gets the form back as it was typed, with the reason
    const refuse = (errorKey) => res.render("pages/contact", { errorKey: `contact.errors.${errorKey}`, values: { name, email, subject, message } });

    // 1. Honeypot check - if filled, it's a bot
    if (website && website.trim() !== '') {
        console.log('Spam detected: honeypot field filled');
        return refuse('generic');
    }

    // 2. Check form submission speed (must take at least 3 seconds)
    if (form_timestamp) {
        const timeDiff = (Date.now() - parseInt(form_timestamp)) / 1000; // in seconds
        if (timeDiff < 3) {
            console.log('Spam detected: form submitted too fast');
            return refuse('tooFast');
        }
        // Also reject if timestamp is too old (more than 1 hour)
        if (timeDiff > 3600) {
            console.log('Form expired: timestamp too old');
            return refuse('expired');
        }
    }

    // 3. Basic validation
    if (!name || !email || !subject || !message) return refuse('required');

    // 4. Check for spam patterns in message (keep the same rules as in contact.ejs)
    const spamPatterns = [
        /\b(viagra|cialis|casino|poker|lottery|winner|prize)\b/i,
        /(.)\1{10,}/, // Repeated characters
        /[A-Z]{30,}/, // Too many uppercase
    ];
    const urlMatches = message.match(/https?:\/\//gi);
    if ((urlMatches && urlMatches.length > 2) || spamPatterns.some(p => p.test(message))) {
        console.log('Spam detected: suspicious content patterns');
        return refuse('suspicious');
    }

    try {
        const backendUrl = process.env.BACKEND_URL || 'http://localhost:8080';

        // Send contact message to backend with reCAPTCHA token
        await axios.post(`${backendUrl}/api/public/contact`, {
            name,
            email,
            subject,
            message,
            recaptchaToken
        }, { timeout: env.BACKEND_TIMEOUT });

        console.log('Contact form submission sent to backend');
        res.render("pages/contact", { sentTo: { name, email }, values: {} });
    } catch (error) {
        console.error('Error submitting contact form:', error.message);
        const reasons = { 400: 'invalid', 429: 'tooMany', 500: 'server' };
        refuse(error.code === 'ECONNREFUSED' ? 'unreachable' : reasons[error.response?.status] || 'generic');
    }
});

// Privacy policy page route
router.get("/privacy", (req, res) => {
    res.render("pages/privacy");
});

// Health check for monitoring: the website is up, and the backend can read its database
router.get("/health", async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
        const { data } = await axios.get(`${env.BACKEND_URL}/api/public/room-types`, { timeout: env.PAGE_DATA_TIMEOUT });
        if (!Array.isArray(data)) throw new Error('unexpected response');
        res.json({ website: 'ok', backend: 'ok' });
    } catch (error) {
        console.error('Health check failed:', error.message);
        res.status(503).json({ website: 'ok', backend: 'unavailable' });
    }
});

// Admin Room Types page route
router.get("/admin/room-types", requireAdmin, (req, res) => {
    res.render("pages/admin-room-types");
});

// Book room form handler
router.post("/book-room", (req, res) => {
    const { arrivalDate, departureDate, adults } = req.body;
    
    const bookingData = {
        arrivalDate,
        departureDate,
        adults
    };
    
    res.redirect(`/GuestDetails?arrival=${arrivalDate}&departure=${departureDate}&adults=${adults}`);
});

// Sitemap route for SEO
router.get("/sitemap.xml", (req, res) => {
    res.header('Content-Type', 'application/xml');
    res.send(generateSitemap());
});

module.exports = router;
