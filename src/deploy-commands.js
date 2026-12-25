require("dotenv").config();
const { REST, Routes } = require("discord.js");
const { loadConfig } = require("./config");
const { commands } = require("./commands");

async function main() {
  const config = loadConfig();
  const rest = new REST({ version: "10" }).setToken(config.token);
  if (config.guildIds.length) {
    for (const guildId of config.guildIds) {
      await rest.put(Routes.applicationGuildCommands(config.clientId, guildId), { body: commands });
      console.log("[deploy] Registered " + commands.length + " commands in guild " + guildId);
    }
  } else {
    await rest.put(Routes.applicationCommands(config.clientId), { body: commands });
    console.log("[deploy] Registered " + commands.length + " global commands");
  }
}
main().catch((error) => {
  console.error("[deploy-error]", error?.message || "Command deployment failed");
  process.exitCode = 1;
});
