const patchNotesFallback = require("../data/patchNotesFallback.json");

const SUPERCOMBO_WIKITEXT_URL =
  "https://wiki.supercombo.gg/api.php?action=parse&page=Street_Fighter_6&format=json&prop=wikitext";

function parsePatchRowsFromWikitext(wikitext) {
  const rows = [];
  const regex = /\|\s*(\d+\.\d+)\s*\|\|\s*(\d{4}-\d{2}-\d{2})\s*\|\|\s*([^\n]+)/g;
  let match = regex.exec(wikitext);

  while (match) {
    rows.push({
      version: match[1],
      date: match[2],
      summary: match[3].replace(/\[\[[^\]]+\|([^\]]+)\]\]/g, "$1").replace(/\[\[([^\]]+)\]\]/g, "$1").trim(),
      source: "SuperCombo Wiki",
      sourceUrl: "https://wiki.supercombo.gg/w/Street_Fighter_6"
    });
    match = regex.exec(wikitext);
  }

  return rows
    .filter((item) => item.version && item.date)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

async function getLatestPatchNote() {
  try {
    const response = await fetch(SUPERCOMBO_WIKITEXT_URL, {
      headers: {
        "User-Agent": "SF6Companion/0.1"
      }
    });

    if (response.ok) {
      const data = await response.json();
      const wikitext = data?.parse?.wikitext?.["*"];
      if (typeof wikitext === "string" && wikitext.length > 0) {
        const rows = parsePatchRowsFromWikitext(wikitext);
        if (rows.length > 0) {
          return {
            ...rows[0],
            retrievedAt: new Date().toISOString(),
            isFallback: false
          };
        }
      }
    }
  } catch (error) {
    return {
      ...patchNotesFallback[0],
      retrievedAt: new Date().toISOString(),
      isFallback: true,
      fallbackReason: error.message
    };
  }

  return {
    ...patchNotesFallback[0],
    retrievedAt: new Date().toISOString(),
    isFallback: true,
    fallbackReason: "Unable to parse remote patch notes source."
  };
}

module.exports = {
  getLatestPatchNote
};
