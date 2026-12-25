const required = ["DISCORD_TOKEN", "DISCORD_CLIENT_ID", "BOT_OWNER_ID", "MONGODB_URI"];
function loadConfig() {
  const missing = required.filter((key) => !process.env[key]?.trim());
  if (missing.length) throw new Error("Missing required environment variables: " + missing.join(", "));
  if (!/^\\d{15,25}$/.test(process.env.BOT_OWNER_ID)) throw new Error("BOT_OWNER_ID must be a Discord user ID.");
  return {
    token: process.env.DISCORD_TOKEN, clientId: process.env.DISCORD_CLIENT_ID,
    ownerId: process.env.BOT_OWNER_ID, mongoUri: process.env.MONGODB_URI,
    guildIds: (process.env.GUILD_IDS || "").split(",").map((v) => v.trim()).filter(Boolean),
    currency: process.env.DEFAULT_CURRENCY || "Robux"
  };
}
module.exports = { loadConfig };
