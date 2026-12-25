const {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle
} = require("discord.js");
const {
  Product, GuildConfig, Order, Review, AnalyticsEvent, PremiumGrant,
  RedeemCode, AuditLog
} = require("./models");
const { rateLimit, hashCode, makeCode, validAssetId, validImageUrl, cleanText } = require("./security");

const commands = [
  new SlashCommandBuilder().setName("setup").setDescription("Configure Crystal Designs channels")
    .addSubcommand(s => s.setName("reviews_channel").setDescription("Set the public review channel")
      .addChannelOption(o => o.setName("channel").setDescription("Text channel").addChannelTypes(ChannelType.GuildText).setRequired(true)))
    .addSubcommand(s => s.setName("forum_channel").setDescription("Set the shirt listing Forum")
      .addChannelOption(o => o.setName("channel").setDescription("Forum channel").addChannelTypes(ChannelType.GuildForum).setRequired(true))),
  new SlashCommandBuilder().setName("product").setDescription("Manage classic shirt listings")
    .addSubcommand(s => s.setName("add").setDescription("Add a classic shirt")
      .addStringOption(o => o.setName("name").setDescription("Listing name").setMaxLength(90).setRequired(true))
      .addStringOption(o => o.setName("asset_id").setDescription("Roblox classic shirt catalog asset ID").setRequired(true))
      .addIntegerOption(o => o.setName("price").setDescription("Price in Robux").setMinValue(1).setMaxValue(100000000).setRequired(true))
      .addStringOption(o => o.setName("image_url").setDescription("HTTPS product image URL").setRequired(true))
      .addStringOption(o => o.setName("description").setDescription("Description").setMaxLength(900)))
    .addSubcommand(s => s.setName("list").setDescription("List active products"))
    .addSubcommand(s => s.setName("archive").setDescription("Archive a product")
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true))),
  new SlashCommandBuilder().setName("shop").setDescription("Browse active Crystal Designs shirts"),
  new SlashCommandBuilder().setName("publish").setDescription("Publish a product to the configured Forum")
    .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true)),
  new SlashCommandBuilder().setName("order").setDescription("Submit and check purchase orders")
    .addSubcommand(s => s.setName("submit").setDescription("Register a purchase for verification")
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true)))
    .addSubcommand(s => s.setName("status").setDescription("Check your latest order status")
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true)))
    .addSubcommand(s => s.setName("manual_verify").setDescription("Record an independently checked purchase (staff only)")
      .addStringOption(o => o.setName("order_id").setDescription("Order ID").setRequired(true))
      .addStringOption(o => o.setName("note").setDescription("Internal verification note").setMaxLength(300).setRequired(true))),
  new SlashCommandBuilder().setName("review").setDescription("Review a shirt after a verified purchase")
    .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true))
    .addIntegerOption(o => o.setName("rating").setDescription("Rating from 1 to 5").setMinValue(1).setMaxValue(5).setRequired(true))
    .addStringOption(o => o.setName("text").setDescription("Your review").setMaxLength(700)),
  new SlashCommandBuilder().setName("analytics").setDescription("View marketplace analytics")
    .addSubcommand(s => s.setName("overview").setDescription("Guild-wide event totals"))
    .addSubcommand(s => s.setName("product").setDescription("Product-specific event totals")
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true))),
  new SlashCommandBuilder().setName("premium").setDescription("Owner-only premium controls")
    .addSubcommand(s => s.setName("grant").setDescription("Grant premium to a member")
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(true)))
    .addSubcommand(s => s.setName("revoke").setDescription("Revoke premium from a member")
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(true))),
  new SlashCommandBuilder().setName("redeem").setDescription("Create or redeem a premium code")
    .addSubcommand(s => s.setName("create").setDescription("Create a one-use code (staff only)")
      .addIntegerOption(o => o.setName("hours").setDescription("Expiry in hours").setMinValue(1).setMaxValue(720).setRequired(true)))
    .addSubcommand(s => s.setName("use").setDescription("Redeem a premium code")
      .addStringOption(o => o.setName("code").setDescription("Your one-use code").setRequired(true))),
].map(c => c.toJSON());

async function event(guildId, type, actorId, productId, metadata = {}) {
  await AnalyticsEvent.create({ guildId, type, actorId, productId, metadata });
}
async function audit(guildId, actorId, action, targetId, details = {}) {
  await AuditLog.create({ guildId, actorId, action, targetId, details });
}
function isStaff(interaction) {
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) || interaction.user.id === process.env.BOT_OWNER_ID;
}
function productIdValid(id) { return /^[a-f0-9]{24}$/i.test(id); }
async function getProduct(guildId, id, activeOnly = true) {
  if (!productIdValid(id)) return null;
  return Product.findOne({ _id: id, guildId, ...(activeOnly ? { active: true } : {}) });
}
function shirtEmbed(product) {
  return new EmbedBuilder().setColor(0x7c5cff).setTitle(product.name)
    .setDescription(product.description || "Roblox classic shirt")
    .setImage(product.imageUrl)
    .addFields(
      { name: "Price", value: product.price.toLocaleString("en-US") + " Robux", inline: true },
      { name: "Asset ID", value: product.assetId, inline: true },
      { name: "Product ID", value: String(product._id), inline: false }
    )
    .setURL("https://www.roblox.com/catalog/" + product.assetId)
    .setFooter({ text: "Crystal Designs • Classic Shirts" });
}
function robloxButton(product) {
  return new ActionRowBuilder().addComponents(new ButtonBuilder()
    .setLabel("View on Roblox").setStyle(ButtonStyle.Link)
    .setURL("https://www.roblox.com/catalog/" + product.assetId));
}
async function handle(interaction) {
  if (!interaction.inGuild()) return interaction.reply({ content: "Use this command inside a server.", ephemeral: true });
  if (!rateLimit(interaction.guildId + ":" + interaction.user.id, 12, 60000))
    return interaction.reply({ content: "You're doing that too quickly. Please wait a minute.", ephemeral: true });

  const guildId = interaction.guildId;
  const root = interaction.commandName;
  const sub = interaction.options.getSubcommand(false);

  if (root === "setup") {
    if (!isStaff(interaction)) return interaction.reply({ content: "You need Manage Server to configure the marketplace.", ephemeral: true });
    const channel = interaction.options.getChannel("channel", true);
    const field = sub === "reviews_channel" ? "reviewsChannelId" : "forumChannelId";
    await GuildConfig.findOneAndUpdate({ guildId }, { $set: { [field]: channel.id } }, { upsert: true, new: true });
    await audit(guildId, interaction.user.id, "setup_" + sub, channel.id);
    return interaction.reply({ content: (sub === "reviews_channel" ? "Reviews" : "Forum listings") + " channel set to " + channel.toString() + ".", ephemeral: true });
  }

  if (root === "product") {
    if (sub === "add") {
      if (!isStaff(interaction)) return interaction.reply({ content: "You need Manage Server to add products.", ephemeral: true });
      const name = cleanText(interaction.options.getString("name", true), 90);
      const assetId = interaction.options.getString("asset_id", true);
      const price = interaction.options.getInteger("price", true);
      const imageUrl = interaction.options.getString("image_url", true);
      if (!validAssetId(assetId)) return interaction.reply({ content: "Enter a valid positive numeric Roblox catalog asset ID.", ephemeral: true });
      if (!validImageUrl(imageUrl)) return interaction.reply({ content: "Image URL must be a valid HTTPS URL.", ephemeral: true });
      try {
        const p = await Product.create({ guildId, name, assetId, price, imageUrl, description: cleanText(interaction.options.getString("description") || "", 900), createdBy: interaction.user.id });
        await audit(guildId, interaction.user.id, "product_created", String(p._id), { assetId, price });
        return interaction.reply({ content: "Product added. ID: " + p._id, embeds: [shirtEmbed(p)], components: [robloxButton(p)], ephemeral: true });
      } catch (e) {
        if (e.code === 11000) return interaction.reply({ content: "That Roblox asset ID is already listed in this server.", ephemeral: true });
        throw e;
      }
    }
    if (sub === "list") {
      const products = await Product.find({ guildId, active: true }).sort({ createdAt: -1 }).limit(15);
      if (!products.length) return interaction.reply({ content: "No active shirts yet.", ephemeral: true });
      const lines = products.map(p => "**" + p.name + "** — " + p.price.toLocaleString("en-US") + " Robux\nID: " + p._id);
      return interaction.reply({ content: lines.join("\n\n").slice(0, 1900), ephemeral: true });
    }
    if (sub === "archive") {
      if (!isStaff(interaction)) return interaction.reply({ content: "You need Manage Server to archive products.", ephemeral: true });
      const id = interaction.options.getString("product_id", true);
      const p = await getProduct(guildId, id, false);
      if (!p) return interaction.reply({ content: "Product not found.", ephemeral: true });
      p.active = false; await p.save(); await audit(guildId, interaction.user.id, "product_archived", id);
      return interaction.reply({ content: "Product archived.", ephemeral: true });
    }
  }

  if (root === "shop") {
    const products = await Product.find({ guildId, active: true }).sort({ createdAt: -1 }).limit(8);
    await event(guildId, "catalog_request", interaction.user.id);
    if (!products.length) return interaction.reply({ content: "The shop is empty for now." });
    return interaction.reply({ content: "Browse our active classic shirts:", embeds: products.slice(0, 5).map(shirtEmbed), components: products.slice(0, 5).map(robloxButton) });
  }

  if (root === "publish") {
    if (!isStaff(interaction)) return interaction.reply({ content: "You need Manage Server to publish listings.", ephemeral: true });
    const p = await getProduct(guildId, interaction.options.getString("product_id", true));
    if (!p) return interaction.reply({ content: "Active product not found.", ephemeral: true });
    const cfg = await GuildConfig.findOne({ guildId });
    const forum = cfg?.forumChannelId ? await interaction.guild.channels.fetch(cfg.forumChannelId).catch(() => null) : null;
    if (!forum || forum.type !== ChannelType.GuildForum) return interaction.reply({ content: "Set a valid Forum channel first with /setup forum_channel.", ephemeral: true });
    const thread = await forum.threads.create({ name: p.name.slice(0, 100), message: { embeds: [shirtEmbed(p)], components: [robloxButton(p)], allowedMentions: { parse: [] } }, reason: "Crystal Designs product publication" });
    await event(guildId, "forum_published", interaction.user.id, p._id);
    await audit(guildId, interaction.user.id, "forum_published", String(p._id), { threadId: thread.id });
    return interaction.reply({ content: "Published **" + p.name + "**: " + thread.url, ephemeral: true });
  }

  if (root === "order") {
    const id = interaction.options.getString(sub === "manual_verify" ? "order_id" : "product_id", true);
    if (sub === "submit") {
      const p = await getProduct(guildId, id);
      if (!p) return interaction.reply({ content: "Active product not found.", ephemeral: true });
      let order = await Order.findOne({ guildId, productId: p._id, buyerId: interaction.user.id });
      if (!order) order = await Order.create({ guildId, productId: p._id, buyerId: interaction.user.id });
      await event(guildId, "order_submitted", interaction.user.id, p._id);
      return interaction.reply({ content: "Order recorded as **" + order.status + "**. This is not purchase verification. Roblox ownership alone cannot prove a transaction. A staff member must independently verify the purchase before a review is unlocked. Order ID: " + order._id, ephemeral: true });
    }
    if (sub === "status") {
      const p = await getProduct(guildId, id, false);
      if (!p) return interaction.reply({ content: "Product not found.", ephemeral: true });
      const order = await Order.findOne({ guildId, productId: p._id, buyerId: interaction.user.id });
      if (!order) return interaction.reply({ content: "No order found for that product.", ephemeral: true });
      return interaction.reply({ content: "Order status: **" + order.status + "**" + (order.status === "verified" ? " (source: " + order.verificationSource + ")" : ""), ephemeral: true });
    }
    if (sub === "manual_verify") {
      if (!isStaff(interaction)) return interaction.reply({ content: "You need Manage Server to verify an order.", ephemeral: true });
      if (!productIdValid(id)) return interaction.reply({ content: "Invalid order ID.", ephemeral: true });
      const order = await Order.findOne({ _id: id, guildId });
      if (!order) return interaction.reply({ content: "Order not found.", ephemeral: true });
      if (order.status === "verified") return interaction.reply({ content: "This order is already verified.", ephemeral: true });
      const note = cleanText(interaction.options.getString("note", true), 300);
      order.status = "verified"; order.verificationSource = "admin_manual"; order.verifiedBy = interaction.user.id; order.verifiedAt = new Date(); order.note = note;
      await order.save();
      await event(guildId, "order_verified", interaction.user.id, order.productId, { source: "admin_manual" });
      await audit(guildId, interaction.user.id, "order_manual_verified", id, { buyerId: order.buyerId, note });
      return interaction.reply({ content: "Order marked **manually verified**. This is an administrator attestation, not automated Roblox verification.", ephemeral: true });
    }
  }

  if (root === "review") {
    const productId = interaction.options.getString("product_id", true);
    const p = await getProduct(guildId, productId, false);
    if (!p) return interaction.reply({ content: "Product not found.", ephemeral: true });
    const order = await Order.findOne({ guildId, productId: p._id, buyerId: interaction.user.id, status: "verified" });
    if (!order) return interaction.reply({ content: "A verified order is required before reviewing this shirt.", ephemeral: true });
    const cfg = await GuildConfig.findOne({ guildId });
    const channel = cfg?.reviewsChannelId ? await interaction.guild.channels.fetch(cfg.reviewsChannelId).catch(() => null) : null;
    if (!channel?.isTextBased()) return interaction.reply({ content: "The review channel is not configured. Ask a server administrator to run /setup reviews_channel.", ephemeral: true });
    const rating = interaction.options.getInteger("rating", true);
    const reviewText = cleanText(interaction.options.getString("text") || "", 700);
    let review;
    try { review = await Review.create({ guildId, productId: p._id, buyerId: interaction.user.id, orderId: order._id, rating, text: reviewText }); }
    catch (e) { if (e.code === 11000) return interaction.reply({ content: "You have already reviewed this shirt.", ephemeral: true }); throw e; }
    const embed = new EmbedBuilder().setColor(0x7c5cff).setTitle("New verified-buyer review")
      .setDescription(reviewText || "No written comment.")
      .addFields({ name: "Product", value: p.name, inline: true }, { name: "Rating", value: "⭐".repeat(rating) + " (" + rating + "/5)", inline: true }, { name: "Buyer", value: "<@" + interaction.user.id + ">", inline: true })
      .setFooter({ text: "Purchase verification: " + order.verificationSource });
    const msg = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    review.messageId = msg.id; await review.save();
    await event(guildId, "review_submitted", interaction.user.id, p._id);
    return interaction.reply({ content: "Thanks — your review has been posted.", ephemeral: true });
  }

  if (root === "analytics") {
    if (!isStaff(interaction)) return interaction.reply({ content: "You need Manage Server to view analytics.", ephemeral: true });
    const productId = sub === "product" ? interaction.options.getString("product_id", true) : null;
    const filter = { guildId, ...(productId ? { productId: productIdValid(productId) ? productId : null } : {}) };
    if (productId && !filter.productId) return interaction.reply({ content: "Invalid product ID.", ephemeral: true });
    const counts = await AnalyticsEvent.aggregate([{ $match: filter }, { $group: { _id: "$type", count: { $sum: 1 } } }]);
    const labels = { catalog_request: "Catalog requests", order_submitted: "Order submissions", order_verified: "Verified orders", review_submitted: "Reviews submitted", forum_published: "Forum publications" };
    const lines = Object.keys(labels).map(k => labels[k] + ": **" + (counts.find(x => x._id === k)?.count || 0) + "**");
    return interaction.reply({ content: (productId ? "Product analytics" : "Guild analytics") + "\n" + lines.join("\n") + "\n\nThese are bot-observed events, not Roblox views, clicks or sales.", ephemeral: true });
  }

  if (root === "premium") {
    if (interaction.user.id !== process.env.BOT_OWNER_ID) return interaction.reply({ content: "Only the configured bot owner can use premium grant controls.", ephemeral: true });
    const user = interaction.options.getUser("user", true);
    if (sub === "grant") {
      await PremiumGrant.findOneAndUpdate({ guildId, userId: user.id }, { $set: { active: true, grantedBy: interaction.user.id }, $unset: { revokedBy: 1, revokedAt: 1 } }, { upsert: true, new: true });
      await audit(guildId, interaction.user.id, "premium_granted", user.id);
      return interaction.reply({ content: "Premium granted to " + user.tag + ".", ephemeral: true });
    }
    await PremiumGrant.findOneAndUpdate({ guildId, userId: user.id }, { $set: { active: false, revokedBy: interaction.user.id, revokedAt: new Date() } }, { upsert: true, new: true });
    await audit(guildId, interaction.user.id, "premium_revoked", user.id);
    return interaction.reply({ content: "Premium revoked for " + user.tag + ".", ephemeral: true });
  }

  if (root === "redeem") {
    if (sub === "create") {
      if (!isStaff(interaction)) return interaction.reply({ content: "You need Manage Server to create codes.", ephemeral: true });
      const code = makeCode();
      const hours = interaction.options.getInteger("hours", true);
      await RedeemCode.create({ guildId, codeHash: hashCode(code), createdBy: interaction.user.id, expiresAt: new Date(Date.now() + hours * 3600000) });
      await audit(guildId, interaction.user.id, "redeem_code_created", undefined, { expiresInHours: hours });
      return interaction.reply({ content: "Your one-use code (shown once):\n" + code + "\nExpires in " + hours + " hour(s). Keep it private.", ephemeral: true });
    }
    const code = interaction.options.getString("code", true);
    if (code.length < 20 || code.length > 80) return interaction.reply({ content: "Invalid or expired code.", ephemeral: true });
    const redeemed = await RedeemCode.findOneAndUpdate(
      { guildId, codeHash: hashCode(code), redeemedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { redeemedBy: interaction.user.id, redeemedAt: new Date() } },
      { new: true }
    );
    if (!redeemed) return interaction.reply({ content: "Invalid, expired or already-used code.", ephemeral: true });
    await PremiumGrant.findOneAndUpdate({ guildId, userId: interaction.user.id }, { $set: { active: true, grantedBy: redeemed.createdBy } }, { upsert: true, new: true });
    await audit(guildId, interaction.user.id, "redeem_code_used", String(redeemed._id));
    return interaction.reply({ content: "Code accepted — premium is now active for you in this server.", ephemeral: true });
  }
}
module.exports = { commands, handle };
