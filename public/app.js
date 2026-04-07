const state = {
  characters: [],
  selectedCharacterId: null
};

const els = {
  characterTabs: document.getElementById("characterTabs"),
  frameSourceInfo: document.getElementById("frameSourceInfo"),
  frameTableBody: document.getElementById("frameTableBody"),
  moveGif: document.getElementById("moveGif"),
  moveName: document.getElementById("moveName"),
  comboCharacter: document.getElementById("comboCharacter"),
  comboList: document.getElementById("comboList"),
  patchCard: document.getElementById("patchCard"),
  tournamentList: document.getElementById("tournamentList"),
  refreshPatch: document.getElementById("refreshPatch"),
  refreshTournament: document.getElementById("refreshTournament"),
  playerForm: document.getElementById("playerForm"),
  playerCodeInput: document.getElementById("playerCodeInput"),
  playerResult: document.getElementById("playerResult")
};

async function fetchJson(url) {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }
  return data;
}

function formatDate(dateString) {
  if (!dateString) return "-";
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return dateString;
  return d.toLocaleString();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderCharacterTabs() {
  els.characterTabs.innerHTML = "";

  state.characters.forEach((char) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = char.name;
    btn.className = state.selectedCharacterId === char.id ? "active" : "";
    btn.addEventListener("click", () => {
      selectCharacter(char.id);
    });
    els.characterTabs.appendChild(btn);
  });
}

function renderFrameData(frameData, characterName, frameSource, characterAvatar) {
  els.frameTableBody.innerHTML = frameData
    .map(
      (row, idx) => `
      <tr>
        <td>${escapeHtml(row.section || "-")}</td>
        <td>${escapeHtml(row.move)}</td>
        <td>${escapeHtml(row.input)}</td>
        <td>${escapeHtml(row.startup)}</td>
        <td>${escapeHtml(row.active)}</td>
        <td>${escapeHtml(row.recovery)}</td>
        <td>${escapeHtml(row.onHit)}</td>
        <td>${escapeHtml(row.onBlock)}</td>
        <td>${escapeHtml(row.rawFrame || "-")}</td>
        <td><button class="preview-btn" data-move-index="${idx}">预览</button></td>
      </tr>
    `
    )
    .join("");

  if (frameSource?.sourceUrl) {
    els.frameSourceInfo.innerHTML = `来源：<a href="${escapeHtml(frameSource.sourceUrl)}" target="_blank" rel="noreferrer">${escapeHtml(
      frameSource.provider || "CAPCOM Official"
    )}</a> | 抓取时间：${formatDate(frameSource.fetchedAt)} | 官网更新时间：${escapeHtml(frameSource.updatedAt || "-")}`;
  } else {
    els.frameSourceInfo.textContent = "来源信息不可用";
  }

  const firstMove = frameData[0];
  if (firstMove) {
    els.moveGif.src = firstMove.gif || characterAvatar;
    els.moveName.textContent = `${characterName} - ${firstMove.move}`;
  }

  Array.from(els.frameTableBody.querySelectorAll(".preview-btn")).forEach((button) => {
    button.addEventListener("click", () => {
      const move = frameData[Number(button.dataset.moveIndex)];
      if (!move) return;
      els.moveGif.src = move.gif || characterAvatar;
      els.moveName.textContent = `${characterName} - ${move.move}`;
    });
  });
}

function renderCombos(combos, characterName) {
  els.comboCharacter.textContent = `当前角色：${characterName}`;
  els.comboList.innerHTML = combos
    .map(
      (combo) => `
      <article class="combo-item">
        <h3>${escapeHtml(combo.title)}</h3>
        <p>难度: ${escapeHtml(combo.difficulty)}</p>
        <p>伤害: ${escapeHtml(combo.damage)}</p>
        <p>Drive 消耗: ${escapeHtml(combo.driveCost)} | Meter 消耗: ${escapeHtml(combo.meterCost)}</p>
        <p class="notation">${escapeHtml(combo.notation)}</p>
        <p>${escapeHtml(combo.notes)}</p>
      </article>
    `
    )
    .join("");
}

async function selectCharacter(characterId) {
  state.selectedCharacterId = characterId;
  renderCharacterTabs();

  const [framePayload, comboPayload] = await Promise.all([
    fetchJson(`/api/characters/${encodeURIComponent(characterId)}/frame-data`),
    fetchJson(`/api/characters/${encodeURIComponent(characterId)}/combos`)
  ]);

  const selectedCharacter = state.characters.find((c) => c.id === characterId);

  renderFrameData(
    framePayload.frameData,
    framePayload.character.name,
    framePayload.frameSource,
    selectedCharacter?.avatar || ""
  );
  renderCombos(comboPayload.combos, comboPayload.character.name);
}

async function loadPatchNotes() {
  els.patchCard.innerHTML = "<p class='muted'>正在获取最新版本信息...</p>";

  try {
    const patch = await fetchJson("/api/patch-notes/latest");
    els.patchCard.innerHTML = `
      <h3>Ver. ${escapeHtml(patch.version)}</h3>
      <p>日期: ${escapeHtml(patch.date)}</p>
      <p>${escapeHtml(patch.summary)}</p>
      <p class="muted">来源: <a href="${escapeHtml(patch.sourceUrl)}" target="_blank" rel="noreferrer">${escapeHtml(
      patch.source || patch.sourceUrl
    )}</a></p>
      <p class="muted">同步时间: ${formatDate(patch.retrievedAt)}${patch.isFallback ? " (回退数据)" : ""}</p>
    `;
  } catch (error) {
    els.patchCard.innerHTML = `<p class="error">版本信息加载失败：${escapeHtml(error.message)}</p>`;
  }
}

async function loadTournaments() {
  els.tournamentList.innerHTML = "<li class='muted'>正在获取赛事数据...</li>";

  try {
    const payload = await fetchJson("/api/tournaments/latest");

    const rows = payload.events
      .map(
        (event) => `
        <li>
          <a href="${escapeHtml(event.url)}" target="_blank" rel="noreferrer">${escapeHtml(event.title)}</a>
          <p>${escapeHtml(event.snippet || "暂无描述")}</p>
          <p class="muted">更新时间: ${formatDate(event.timestamp)}</p>
        </li>
      `
      )
      .join("");

    const fallbackLine = payload.isFallback
      ? `<li class="muted">当前使用本地回退数据：${escapeHtml(payload.fallbackReason || "unknown")}</li>`
      : "";

    els.tournamentList.innerHTML = rows + fallbackLine;
  } catch (error) {
    els.tournamentList.innerHTML = `<li class="error">赛事数据加载失败：${escapeHtml(error.message)}</li>`;
  }
}

async function loadCharacters() {
  const payload = await fetchJson("/api/characters");
  state.characters = payload.characters || [];

  if (state.characters.length === 0) {
    throw new Error("角色列表为空");
  }

  state.selectedCharacterId = state.characters[0].id;
  renderCharacterTabs();
  await selectCharacter(state.selectedCharacterId);
}

async function queryPlayerRank(code) {
  els.playerResult.innerHTML = "<p class='muted'>查询中...</p>";

  try {
    const result = await fetchJson(`/api/players/${encodeURIComponent(code)}/rank`);
    const p = result.profile;

    els.playerResult.innerHTML = `
      <h3>${escapeHtml(p.displayName)}</h3>
      <p>用户码: ${escapeHtml(p.playerCode)}</p>
      <p>段位: ${escapeHtml(p.rank)}</p>
      <p>LP: ${escapeHtml(p.leaguePoints)}</p>
      <p>MR: ${escapeHtml(p.mr == null ? "-" : p.mr)}</p>
      <p>地区: ${escapeHtml(p.region)}</p>
      <p class="muted">更新时间: ${formatDate(p.updatedAt)}${result.isFallback ? " (回退/样例数据)" : ""}</p>
    `;
  } catch (error) {
    els.playerResult.innerHTML = `<p class="error">查询失败：${escapeHtml(error.message)}</p>`;
  }
}

function bindEvents() {
  els.refreshPatch.addEventListener("click", loadPatchNotes);
  els.refreshTournament.addEventListener("click", loadTournaments);
  els.playerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const code = els.playerCodeInput.value.trim();
    if (!code) {
      els.playerResult.innerHTML = "<p class='error'>请输入用户码。</p>";
      return;
    }
    queryPlayerRank(code);
  });
}

async function bootstrap() {
  bindEvents();

  try {
    await Promise.all([loadCharacters(), loadPatchNotes(), loadTournaments()]);
  } catch (error) {
    document.body.innerHTML = `<main class="container"><section class="panel"><h2>初始化失败</h2><p class="error">${escapeHtml(
      error.message
    )}</p></section></main>`;
  }
}

bootstrap();
