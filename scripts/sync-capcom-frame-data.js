const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const metaPath = path.join(ROOT, "server", "data", "charactersMeta.json");
const outputPath = path.join(ROOT, "server", "data", "characters.json");

const BASE_URL = "https://www.streetfighter.com/6/en-uk/character";
const MIRROR_PREFIX = "https://r.jina.ai/http://";

const SECTION_HEADERS = new Set([
  "Normal Moves",
  "Unique Attacks",
  "Special Moves",
  "Super Arts",
  "Throws",
  "Common Moves",
  "Drive System",
  "Drive Reversal",
  "Drive Impact"
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options = {}, maxAttempts = 4) {
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(url, options);
      if (response.status === 429 && attempt < maxAttempts) {
        await sleep(1200 * attempt);
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        await sleep(800 * attempt);
        continue;
      }
      throw error;
    }
  }

  if (lastError) {
    throw lastError;
  }

  throw new Error("Unknown fetch retry failure");
}

function cleanStatsLine(line) {
  return String(line || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/\u3000/g, " ")
    .trim();
}

function isStatsLine(line) {
  const text = String(line || "").trim();
  return text.includes("![Image") || /^\(During|^\(After/.test(text);
}

function looksLikeMoveName(line) {
  const text = String(line || "").trim();
  if (!text) return false;
  if (SECTION_HEADERS.has(text)) return false;
  if (text.startsWith("Title:")) return false;
  if (text.startsWith("URL Source:")) return false;
  if (text === "Markdown Content:") return false;
  if (text.startsWith("# ")) return false;
  if (text.startsWith("![Image")) return false;
  if (/^\(During|^\(After/.test(text)) return false;
  if (/^\*\s+/.test(text)) return false;
  return true;
}

function splitHitBlock(token) {
  const t = String(token || "").trim().replace(/^\*/, "");
  if (!t) return null;

  let m = t.match(/^(\d+)D(-?\d+)$/);
  if (m) {
    return {
      recovery: m[1],
      onHit: "D",
      onBlock: m[2]
    };
  }

  m = t.match(/^(\d+)-([0-9]+)-([0-9]+)$/);
  if (m) {
    return {
      recovery: m[1],
      onHit: `-${m[2]}`,
      onBlock: `-${m[3]}`
    };
  }

  m = t.match(/^(\d+)--([0-9]+)$/);
  if (m) {
    return {
      recovery: m[1],
      onHit: "-",
      onBlock: `-${m[2]}`
    };
  }

  m = t.match(/^(-?\d+)-([0-9]+)$/);
  if (m) {
    return {
      onHit: m[1],
      onBlock: `-${m[2]}`
    };
  }

  m = t.match(/^D-([0-9]+)$/);
  if (m) {
    return {
      onHit: "D",
      onBlock: `-${m[1]}`
    };
  }

  return null;
}
function extractFrameFields(rawStats) {
  const cleaned = cleanStatsLine(rawStats);
  const tokens = cleaned.split(" ").filter(Boolean);

  const parsed = {
    input: "",
    startup: "",
    active: "",
    recovery: "",
    onHit: "",
    onBlock: "",
    raw: cleaned
  };

  let idx = 0;

  if (/^[A-Z]{1,4}$/.test(tokens[idx] || "")) {
    parsed.input = tokens[idx];
    idx += 1;
  }

  if (/^\*?\d+$/.test(tokens[idx] || "")) {
    parsed.startup = tokens[idx].replace(/^\*/, "");
    idx += 1;
  }

  const activeToken = tokens[idx] || "";

  if (/^\*?\d+-\d+\*\d+$/.test(activeToken)) {
    const [active, recovery] = activeToken.split("*");
    parsed.active = active.replace(/^\*/, "");
    parsed.recovery = recovery.replace(/^\*/, "");
    idx += 1;
  } else if (/^\*?\d+-\d+$/.test(activeToken)) {
    parsed.active = activeToken.replace(/^\*/, "");
    idx += 1;
  } else if (/^\*?\d+$/.test(activeToken) && /^total$/i.test(tokens[idx + 1] || "") && /^frames?$/i.test(tokens[idx + 2] || "")) {
    parsed.recovery = `${activeToken.replace(/^\*/, "")} total frames`;
    idx += 3;
  } else if (/^\d+\s*frame\(s\)\s*after\s*landing$/i.test(tokens.slice(idx, idx + 5).join(" "))) {
    parsed.recovery = tokens.slice(idx, idx + 5).join(" ");
    idx += 5;
  }

  if (!parsed.recovery) {
    const next = tokens[idx] || "";

    if (/^\*?\d+$/.test(next)) {
      const compositeAfterNumber = splitHitBlock(tokens[idx + 1] || "");
      if (!parsed.active && compositeAfterNumber?.recovery) {
        parsed.active = next.replace(/^\*/, "");
      } else {
        parsed.recovery = next.replace(/^\*/, "");
      }
      idx += 1;
    } else if (/^\*?\d+\+\d+\s*frame\(s\)\s*after\s*landing$/i.test(tokens.slice(idx, idx + 6).join(" "))) {
      parsed.recovery = tokens.slice(idx, idx + 6).join(" ");
      idx += 6;
    } else if (/^\d+\s*frame\(s\)\s*after\s*landing$/i.test(tokens.slice(idx, idx + 5).join(" "))) {
      parsed.recovery = tokens.slice(idx, idx + 5).join(" ");
      idx += 5;
    } else {
      const composite = splitHitBlock(next);
      if (composite) {
        if (composite.recovery) parsed.recovery = composite.recovery;
        if (composite.onHit) parsed.onHit = composite.onHit;
        if (composite.onBlock) parsed.onBlock = composite.onBlock;
        idx += 1;
      }
    }
  }

  if (!parsed.onHit || !parsed.onBlock) {
    const next = tokens[idx] || "";
    const composite = splitHitBlock(next);
    if (composite) {
      if (composite.recovery) parsed.recovery = composite.recovery;
      if (composite.onHit) parsed.onHit = composite.onHit;
      if (composite.onBlock) parsed.onBlock = composite.onBlock;
      idx += 1;
    } else if (/^(D|-|[-+]?\d+)$/.test(next) && /^[-+]?\d+$/.test(tokens[idx + 1] || "")) {
      parsed.onHit = next;
      parsed.onBlock = tokens[idx + 1];
      idx += 2;
    }
  }

  return parsed;
}
function parseCharacterFrameData(markdown, meta) {
  const lines = markdown.split(/\r?\n/);
  const moves = [];
  let section = "Uncategorized";

  for (let i = 0; i < lines.length; i += 1) {
    const line = String(lines[i] || "").trim();

    if (!line) {
      continue;
    }

    if (SECTION_HEADERS.has(line)) {
      section = line;
      continue;
    }

    if (!looksLikeMoveName(line)) {
      continue;
    }

    let j = i + 1;
    while (j < lines.length && !String(lines[j] || "").trim()) {
      j += 1;
    }

    if (j >= lines.length) {
      continue;
    }

    const statsCandidate = String(lines[j] || "").trim();
    if (!isStatsLine(statsCandidate)) {
      continue;
    }

    const fields = extractFrameFields(statsCandidate);
    moves.push({
      section,
      move: line,
      input: fields.input || "-",
      startup: fields.startup || "-",
      active: fields.active || "-",
      recovery: fields.recovery || "-",
      onHit: fields.onHit || "-",
      onBlock: fields.onBlock || "-",
      rawFrame: fields.raw,
      gif: meta.avatar
    });

    i = j;
  }

  return moves;
}

function createDefaultCombos(meta) {
  return [
    {
      title: "官方连段待补全",
      difficulty: "-",
      damage: "-",
      meterCost: "-",
      driveCost: "-",
      notation: "-",
      notes: `${meta.name} 的连段暂未录入。可在后续版本补充实战连段。`
    }
  ];
}

async function fetchCharacterFrames(meta) {
  const sourceUrl = `${BASE_URL}/${meta.id}/frame`;
  const mirrorUrl = `${MIRROR_PREFIX}${sourceUrl}`;

  const response = await fetchWithRetry(mirrorUrl, {
    headers: {
      "User-Agent": "SF6CompanionSync/0.1"
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const markdown = await response.text();
  const frameData = parseCharacterFrameData(markdown, meta);

  if (frameData.length === 0) {
    throw new Error("No frame rows parsed from source markdown.");
  }

  const updatedAt = markdown.match(/Updated\s+(\d{2}\.\d{2}\.\d{4}|\d{4}-\d{2}-\d{2})/i)?.[1] || null;

  return {
    id: meta.id,
    name: meta.name,
    style: meta.style,
    avatar: meta.avatar,
    frameSource: {
      provider: "CAPCOM Official",
      sourceUrl,
      fetchedVia: mirrorUrl,
      updatedAt,
      fetchedAt: new Date().toISOString()
    },
    frameData,
    combos: createDefaultCombos(meta)
  };
}

async function main() {
  const charactersMeta = JSON.parse(fs.readFileSync(metaPath, "utf8").replace(/^\uFEFF/, ""));

  let existing = [];
  if (fs.existsSync(outputPath)) {
    existing = JSON.parse(fs.readFileSync(outputPath, "utf8").replace(/^\uFEFF/, ""));
  }

  const existingMap = new Map(existing.map((item) => [item.id, item]));
  const resultMap = new Map(existingMap);
  const failures = [];

  const targetIds = new Set(process.argv.slice(2).map((id) => id.trim().toLowerCase()).filter(Boolean));
  const metasToSync = targetIds.size > 0 ? charactersMeta.filter((meta) => targetIds.has(meta.id)) : charactersMeta;

  for (const meta of metasToSync) {
    process.stdout.write(`[sync] ${meta.id} ... `);
    try {
      const character = await fetchCharacterFrames(meta);
      resultMap.set(meta.id, character);
      process.stdout.write(`ok (${character.frameData.length} moves)\n`);
    } catch (error) {
      failures.push({ id: meta.id, reason: error.message });
      const fallback = existingMap.get(meta.id);
      if (fallback) {
        resultMap.set(meta.id, fallback);
        process.stdout.write(`fail (${error.message}) -> kept existing data\n`);
      } else {
        process.stdout.write(`fail (${error.message})\n`);
      }
    }

    await sleep(500);
  }

  const ordered = charactersMeta
    .map((meta) => resultMap.get(meta.id))
    .filter(Boolean);

  fs.writeFileSync(outputPath, `${JSON.stringify(ordered, null, 2)}\n`, "utf8");

  process.stdout.write(`\nGenerated ${ordered.length} characters -> ${outputPath}\n`);

  if (failures.length > 0) {
    process.stdout.write(`Failures (${failures.length}):\n`);
    for (const failed of failures) {
      process.stdout.write(`- ${failed.id}: ${failed.reason}\n`);
    }
    process.exitCode = 1;
  }
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});














