const characters = require("../data/characters.json");

function normalizeId(characterId) {
  return String(characterId || "").trim().toLowerCase();
}

function listCharacters() {
  return characters.map((char) => ({
    id: char.id,
    name: char.name,
    style: char.style,
    avatar: char.avatar
  }));
}

function getCharacterOrNull(characterId) {
  const normalizedId = normalizeId(characterId);
  return characters.find((char) => char.id === normalizedId) || null;
}

function getFrameData(characterId) {
  const character = getCharacterOrNull(characterId);
  if (!character) {
    return null;
  }
  return {
    character: {
      id: character.id,
      name: character.name
    },
    frameSource: {
      ...(character.frameSource || {}),
      fetchedAt: character.frameSource?.fetchedAt || null
    },
    frameData: character.frameData
  };
}

function getCombos(characterId) {
  const character = getCharacterOrNull(characterId);
  if (!character) {
    return null;
  }
  return {
    character: {
      id: character.id,
      name: character.name
    },
    combos: character.combos
  };
}

module.exports = {
  listCharacters,
  getFrameData,
  getCombos
};
