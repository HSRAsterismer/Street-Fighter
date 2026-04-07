const path = require("path");
const express = require("express");
const config = require("./config");
const { listCharacters, getFrameData, getCombos } = require("./services/charactersService");
const { getLatestPatchNote } = require("./services/patchNotesService");
const { getLatestTournaments } = require("./services/liquipediaService");
const { getPlayerRank } = require("./services/playerService");

const app = express();
const publicDir = path.join(config.appRoot, "public");

app.use(express.json());
app.use(express.static(publicDir));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "sf6-companion-app",
    now: new Date().toISOString()
  });
});

app.get("/api/characters", (_req, res) => {
  res.json({
    characters: listCharacters()
  });
});

app.get("/api/characters/:id/frame-data", (req, res) => {
  const data = getFrameData(req.params.id);
  if (!data) {
    res.status(404).json({ error: "Character not found." });
    return;
  }
  res.json(data);
});

app.get("/api/characters/:id/combos", (req, res) => {
  const data = getCombos(req.params.id);
  if (!data) {
    res.status(404).json({ error: "Character not found." });
    return;
  }
  res.json(data);
});

app.get("/api/patch-notes/latest", async (_req, res) => {
  const note = await getLatestPatchNote();
  res.json(note);
});

app.get("/api/tournaments/latest", async (_req, res) => {
  const payload = await getLatestTournaments();
  res.json(payload);
});

app.get("/api/players/:code/rank", async (req, res) => {
  const result = await getPlayerRank(req.params.code);

  if (result.error) {
    res.status(400).json(result);
    return;
  }

  res.json(result);
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`SF6 Companion app is running at http://localhost:${config.port}`);
});
