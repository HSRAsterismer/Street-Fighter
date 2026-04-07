const { playerProvider } = require("../config");

const localMockPlayers = {
  "A1B2C3": {
    playerCode: "A1B2C3",
    displayName: "RisingHadou",
    rank: "Master",
    leaguePoints: 25120,
    mr: 1588,
    region: "JP",
    updatedAt: "2026-04-01T10:30:00.000Z"
  },
  "CN9988": {
    playerCode: "CN9988",
    displayName: "DriveRushCN",
    rank: "Diamond 3",
    leaguePoints: 21340,
    mr: null,
    region: "CN",
    updatedAt: "2026-04-02T07:45:00.000Z"
  }
};

function normalizeCode(code) {
  return String(code || "").trim().toUpperCase();
}

function isValidCode(code) {
  return /^[A-Z0-9]{5,16}$/.test(code);
}

async function fetchPlayerFromRemoteProvider(code) {
  if (!playerProvider.baseUrl) {
    return null;
  }

  const endpoint = `${playerProvider.baseUrl.replace(/\/$/, "")}/players/${encodeURIComponent(code)}`;
  const headers = {
    "Content-Type": "application/json"
  };

  if (playerProvider.token) {
    headers.Authorization = `Bearer ${playerProvider.token}`;
  }

  const response = await fetch(endpoint, { headers });

  if (!response.ok) {
    throw new Error(`Remote player provider failed with status ${response.status}`);
  }

  const data = await response.json();

  return {
    playerCode: code,
    displayName: data.displayName || data.nickname || "Unknown",
    rank: data.rank || data.league || "Unknown",
    leaguePoints: Number(data.leaguePoints || data.lp || 0),
    mr: data.mr == null ? null : Number(data.mr),
    region: data.region || "Unknown",
    updatedAt: data.updatedAt || new Date().toISOString()
  };
}

async function getPlayerRank(codeInput) {
  const code = normalizeCode(codeInput);

  if (!isValidCode(code)) {
    return {
      error: "用户码格式不正确，请输入 5-16 位英文或数字。"
    };
  }

  try {
    const remote = await fetchPlayerFromRemoteProvider(code);
    if (remote) {
      return {
        profile: remote,
        isFallback: false,
        source: "remote-provider"
      };
    }
  } catch (error) {
    const fallbackProfile = localMockPlayers[code];
    if (fallbackProfile) {
      return {
        profile: fallbackProfile,
        isFallback: true,
        source: "local-fallback",
        fallbackReason: error.message
      };
    }

    return {
      error: `远程查询失败：${error.message}`
    };
  }

  const profile = localMockPlayers[code];
  if (!profile) {
    return {
      error:
        "暂未命中示例数据。可在 server/services/playerService.js 增加本地样例，或配置 BUCKLER_API_BASE_URL 接入真实数据。"
    };
  }

  return {
    profile,
    isFallback: true,
    source: "local-fallback"
  };
}

module.exports = {
  getPlayerRank
};
