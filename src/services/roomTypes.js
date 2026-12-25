// Room types from the booking system, kept for five minutes for pages that only display them
const axios = require('axios');
const env = require('../utils/env');

let cached = null;

async function getRoomTypes() {
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.rooms;
  try {
    const { data } = await axios.get(`${env.BACKEND_URL}/api/public/room-types`, { timeout: env.PAGE_DATA_TIMEOUT });
    if (!Array.isArray(data)) throw new Error('unexpected response');
    cached = { at: Date.now(), rooms: data };
    return data;
  } catch (error) {
    console.error('Error loading room types:', error.message);
    return cached ? cached.rooms : [];
  }
}

module.exports = { getRoomTypes };
