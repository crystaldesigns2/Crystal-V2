require("dotenv").config();
const mongoose = require("mongoose");
const { Client, GatewayIntentBits, Events } = require("discord.js");
const { loadConfig } = require("./config");
const { handle, handleButton } = require("./commands");

async function main() {
  const config = loadConfig();
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  console.log("[startup] MongoDB connected");
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.once(Events.ClientReady, (readyClient) => {
    console.log("[startup] Logged in as " + readyClient.user.tag);
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand() && !interaction.isButton()) return;
    try {
      if (interaction.isButton()) await handleButton(interaction);
      else await handle(interaction);
    } catch (error) {
      // Do not log interaction option values, credentials, or redemption codes.
      console.error("[command-error]", {
        command: interaction.commandName,
        guildId: interaction.guildId,
        userId: interaction.user?.id,
        error: error?.message || "Unknown error"
      });
      const payload = { content: "Something went wrong while processing that command. Please try again or contact a server administrator.", ephemeral: true };
      if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
      else await interaction.reply(payload).catch(() => {});
    }
  });

  await client.login(config.token);

  const shutdown = async (signal) => {
    console.log("[shutdown] " + signal);
    client.destroy();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error("[fatal]", error?.message || "Startup failed");
  process.exitCode = 1;
});
