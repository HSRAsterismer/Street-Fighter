const tournamentsFallback = require("../data/tournamentsFallback.json");
const { liquipedia } = require("../config");

const LIQUIPEDIA_SEARCH_URL =
  "https://liquipedia.net/streetfighter/api.php?action=query&list=search&srsearch=Street%20Fighter%206%20tournament&srlimit=8&format=json";

async function getLatestTournaments() {
  const headers = {
    "User-Agent": liquipedia.appName
  };

  if (liquipedia.token) {
    headers.Authorization = `Apikey ${liquipedia.token}`;
  }

  try {
    const response = await fetch(LIQUIPEDIA_SEARCH_URL, { headers });

    if (!response.ok) {
      throw new Error(`Liquipedia request failed with status ${response.status}`);
    }

    const data = await response.json();
    const list = data?.query?.search || [];

    if (!Array.isArray(list) || list.length === 0) {
      throw new Error("Liquipedia returned an empty tournament list.");
    }

    const events = list
      .map((item) => ({
        title: item.title,
        snippet: String(item.snippet || "").replace(/<[^>]+>/g, ""),
        timestamp: item.timestamp,
        url: `https://liquipedia.net/streetfighter/${encodeURIComponent(item.title.replace(/\s+/g, "_"))}`
      }))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return {
      events,
      retrievedAt: new Date().toISOString(),
      isFallback: false
    };
  } catch (error) {
    return {
      events: tournamentsFallback,
      retrievedAt: new Date().toISOString(),
      isFallback: true,
      fallbackReason: error.message
    };
  }
}

module.exports = {
  getLatestTournaments
};
