const fs = require("fs");
const path = require("path");

const appRoot = path.resolve(__dirname, "..");
const envPath = path.join(appRoot, ".env");

if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const equalIndex = trimmed.indexOf("=");
    if (equalIndex <= 0) {
      continue;
    }

    const key = trimmed.slice(0, equalIndex).trim();
    const value = trimmed.slice(equalIndex + 1).trim();

    if (process.env[key] == null) {
      process.env[key] = value;
    }
  }
}

function readEnv(name, fallback = "") {
  return (process.env[name] || fallback).trim();
}

module.exports = {
  port: Number(readEnv("PORT", "3000")),
  appRoot,
  liquipedia: {
    appName: readEnv("LIQUIPEDIA_APP_NAME", "SF6Companion/0.1 (no-contact)"),
    token: readEnv("LIQUIPEDIA_API_TOKEN", "")
  },
  playerProvider: {
    baseUrl: readEnv("BUCKLER_API_BASE_URL", ""),
    token: readEnv("BUCKLER_API_TOKEN", "")
  }
};
