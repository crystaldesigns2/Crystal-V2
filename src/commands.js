const {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle
} = require("discord.js");
const {
  Product, GuildConfig, Order, Review, AnalyticsEvent, PremiumGrant,
  RedeemCode, AuditLog, Wishlist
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
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true)))
    .addSubcommand(s => s.setName("edit").setDescription("Edit a listing")
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true))
      .addStringOption(o => o.setName("name").setDescription("New name").setMaxLength(90))
      .addIntegerOption(o => o.setName("price").setDescription("New Robux price").setMinValue(1).setMaxValue(100000000))
      .addStringOption(o => o.setName("description").setDescription("New description").setMaxLength(900)))
    .addSubcommand(s => s.setName("feature").setDescription("Feature or unfeature a listing")
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true))
      .addBooleanOption(o => o.setName("enabled").setDescription("Whether it should be featured").setRequired(true))),
  new SlashCommandBuilder().setName("shop").setDescription("Browse active Crystal Designs shirts")
    .addStringOption(o => o.setName("search").setDescription("Search shirt names and descriptions").setMaxLength(60))
    .addStringOption(o => o.setName("sort").setDescription("How to sort the catalogue")
      .addChoices({ name: "Newest", value: "newest" }, { name: "Price: low to high", value: "price_low" }, { name: "Price: high to low", value: "price_high" }, { name: "Featured first", value: "featured" })),
  new SlashCommandBuilder().setName("wishlist").setDescription("Manage your saved shirts")
    .addSubcommand(s => s.setName("add").setDescription("Save a shirt")
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true)))
    .addSubcommand(s => s.setName("remove").setDescription("Remove a saved shirt")
      .addStringOption(o => o.setName("product_id").setDescription("Product ID").setRequired(true)))
    .addSubcommand(s => s.setName("list").setDescription("View your saved shirts")),
  new SlashCommandBuilder().setName("leaderboard").setDescription("View top shirts by verified orders")
    .addIntegerOption(o => o.setName("limit").setDescription("Number of products (1-10)").setMinValue(1).setMaxValue(10)),
  new SlashCommandBuilder().setName("dashboard").setDescription("Open your private customer dashboard"),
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
    .addSubcommand(s => s.setName("panel").setDescription("Open the staff analytics dashboard"))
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
function productButtons(product) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("Order")
      .setStyle(ButtonStyle.Link)
      .setURL("https://www.roblox.com/catalog/" + product.assetId),
    new ButtonBuilder()
      .setCustomId("crystal:verify:" + product._id)
      .setLabel("Verify")
      .setStyle(ButtonStyle.Primary)
  );
}
async function handle(interaction) {
  if (!interaction.inGuild()) return interaction.reply({ content: "Use this command inside a server." });
  await interaction.deferReply({ ephemeral: interaction.commandName !== "shop" });
  if (!rateLimit(interaction.guildId + ":" + interaction.user.id, 12, 60000))
    return interaction.editReply({ content: "You're doing that too quickly. Please wait a minute." });

  const guildId = interaction.guildId;
  const root = interaction.commandName;
  const sub = interaction.options.getSubcommand(false);

  if (root === "setup") {
    if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to configure the marketplace." });
    const channel = interaction.options.getChannel("channel", true);
    const field = sub === "reviews_channel" ? "reviewsChannelId" : "forumChannelId";
    await GuildConfig.findOneAndUpdate({ guildId }, { $set: { [field]: channel.id } }, { upsert: true, new: true });
    await audit(guildId, interaction.user.id, "setup_" + sub, channel.id);
    return interaction.editReply({ content: (sub === "reviews_channel" ? "Reviews" : "Forum listings") + " channel set to " + channel.toString() + "." });
  }

  if (root === "product") {
    if (sub === "add") {
      if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to add products." });
      const name = cleanText(interaction.options.getString("name", true), 90);
      const assetId = interaction.options.getString("asset_id", true);
      const price = interaction.options.getInteger("price", true);
      const imageUrl = interaction.options.getString("image_url", true);
      if (!validAssetId(assetId)) return interaction.editReply({ content: "Enter a valid positive numeric Roblox catalog asset ID." });
      if (!validImageUrl(imageUrl)) return interaction.editReply({ content: "Image URL must be a valid HTTPS URL." });
      try {
        const p = await Product.create({ guildId, name, assetId, price, imageUrl, description: cleanText(interaction.options.getString("description") || "", 900), createdBy: interaction.user.id });
        await audit(guildId, interaction.user.id, "product_created", String(p._id), { assetId, price });
        return interaction.editReply({ content: "Product added. ID: " + p._id, embeds: [shirtEmbed(p)], components: [productButtons(p)] });
      } catch (e) {
        if (e.code === 11000) return interaction.editReply({ content: "That Roblox asset ID is already listed in this server." });
        throw e;
      }
    }
    if (sub === "list") {
      const products = await Product.find({ guildId, active: true }).sort({ createdAt: -1 }).limit(15);
      if (!products.length) return interaction.editReply({ content: "No active shirts yet." });
      const lines = products.map(p => "**" + p.name + "** — " + p.price.toLocaleString("en-US") + " Robux\nID: " + p._id);
      return interaction.editReply({ content: lines.join("\n\n").slice(0, 1900) });
    }
    if (sub === "edit" || sub === "feature") {
      if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to edit listings." });
      const id = interaction.options.getString("product_id", true);
      const p = await getProduct(guildId, id, false);
      if (!p) return interaction.editReply({ content: "Product not found." });
      if (sub === "feature") p.featured = interaction.options.getBoolean("enabled", true);
      else {
        const name = interaction.options.getString("name");
        const price = interaction.options.getInteger("price");
        const description = interaction.options.getString("description");
        if (name !== null) p.name = cleanText(name, 90);
        if (price !== null) p.price = price;
        if (description !== null) p.description = cleanText(description, 900);
        if (name === null && price === null && description === null) return interaction.editReply({ content: "Supply at least one field to change." });
      }
      await p.save();
      await audit(guildId, interaction.user.id, sub === "feature" ? "product_feature_toggled" : "product_edited", id);
      return interaction.editReply({ content: sub === "feature" ? (p.featured ? "Product featured in the shop." : "Product removed from featured listings.") : "Product updated.", embeds: [shirtEmbed(p)], components: [productButtons(p)] });
    }
    if (sub === "archive") {
      if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to archive products." });
      const id = interaction.options.getString("product_id", true);
      const p = await getProduct(guildId, id, false);
      if (!p) return interaction.editReply({ content: "Product not found." });
      p.active = false; await p.save(); await audit(guildId, interaction.user.id, "product_archived", id);
      return interaction.editReply({ content: "Product archived." });
    }
  }

  if (root === "shop") {
    const search = interaction.options.getString("search");
    const sort = interaction.options.getString("sort") || "featured";
    const filter = { guildId, active: true };
    if (search) {
      const safeSearch = search.replace(/[^a-z0-9 _-]/gi, "").trim();
      if (safeSearch) filter.$or = [{ name: { $regex: safeSearch, $options: "i" } }, { description: { $regex: safeSearch, $options: "i" } }];
    }
    const sortSpec = sort === "price_low" ? { price: 1, createdAt: -1 } : sort === "price_high" ? { price: -1, createdAt: -1 } : sort === "newest" ? { createdAt: -1 } : { featured: -1, createdAt: -1 };
    const products = await Product.find(filter).sort(sortSpec).limit(5);
    await event(guildId, "catalog_request", interaction.user.id, undefined, { search: Boolean(search), sort });
    if (!products.length) return interaction.editReply({ content: "The shop is empty for now." });
    return interaction.editReply({ content: search ? "Search results for **" + cleanText(search, 60) + "**:" : "Browse our active classic shirts:", embeds: products.map(shirtEmbed), components: products.map(productButtons) });
  }

  if (root === "wishlist") {
    const sub = interaction.options.getSubcommand();
    if (sub === "list") {
      const saved = await Wishlist.find({ guildId, userId: interaction.user.id }).sort({ createdAt: -1 }).limit(10).populate("productId");
      const valid = saved.filter(x => x.productId && x.productId.active);
      if (!valid.length) return interaction.editReply({ content: "Your wishlist is empty. Save a shirt with /wishlist add." });
      return interaction.editReply({ content: valid.map((x, i) => (i + 1) + ". **" + x.productId.name + "** — " + x.productId.price.toLocaleString("en-US") + " Robux\nID: " + x.productId._id).join("\n\n").slice(0, 1900) });
    }
    const id = interaction.options.getString("product_id", true);
    const p = await getProduct(guildId, id, sub === "add");
    if (!p) return interaction.editReply({ content: "Active product not found." });
    if (sub === "add") {
      try { await Wishlist.create({ guildId, userId: interaction.user.id, productId: p._id }); }
      catch (e) { if (e.code === 11000) return interaction.editReply({ content: "That shirt is already on your wishlist." }); throw e; }
      await audit(guildId, interaction.user.id, "wishlist_added", id);
      return interaction.editReply({ content: "Saved **" + p.name + "** to your wishlist." });
    }
    const removed = await Wishlist.deleteOne({ guildId, userId: interaction.user.id, productId: p._id });
    return interaction.editReply({ content: removed.deletedCount ? "Removed **" + p.name + "** from your wishlist." : "That shirt wasn't on your wishlist." });
  }

  if (root === "dashboard") {
    const userId = interaction.user.id;
    const [totalOrders, verifiedOrders, pendingOrders, wishlistCount, reviewCount, recentOrders] = await Promise.all([
      Order.countDocuments({ guildId, buyerId: userId }),
      Order.countDocuments({ guildId, buyerId: userId, status: "verified" }),
      Order.countDocuments({ guildId, buyerId: userId, status: "pending" }),
      Wishlist.countDocuments({ guildId, userId }),
      Review.countDocuments({ guildId, buyerId: userId }),
      Order.find({ guildId, buyerId: userId }).sort({ updatedAt: -1 }).limit(5).populate("productId")
    ]);
    const recent = recentOrders.length
      ? recentOrders.map(o => {
          const name = o.productId?.name || "Archived product";
          const status = o.status === "verified" ? "Verified" : "Pending";
          return "**" + cleanText(name, 80) + "** — " + status;
        }).join("\\n")
      : "No orders yet. Browse the catalogue with /shop.";
    const embed = new EmbedBuilder().setColor(0x7c5cff)
      .setTitle("Crystal Designs • Customer Dashboard")
      .setDescription("Your private marketplace activity overview.")
      .addFields(
        { name: "Orders", value: String(totalOrders), inline: true },
        { name: "Verified", value: String(verifiedOrders), inline: true },
        { name: "Pending", value: String(pendingOrders), inline: true },
        { name: "Wishlist", value: String(wishlistCount), inline: true },
        { name: "Reviews", value: String(reviewCount), inline: true },
        { name: "Recent orders", value: recent.slice(0, 1024), inline: false }
      )
      .setFooter({ text: "Order verification is staff-recorded; Roblox ownership alone is not proof of purchase." })
      .setTimestamp(new Date());
    return interaction.editReply({ embeds: [embed], ephemeral: true });
  }

  if (root === "leaderboard") {
    const limit = interaction.options.getInteger("limit") || 5;
    const rows = await Order.aggregate([
      { $match: { guildId, status: "verified" } },
      { $group: { _id: "$productId", verifiedOrders: { $sum: 1 } } },
      { $sort: { verifiedOrders: -1 } }, { $limit: limit },
      { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "product" } },
      { $unwind: "$product" }, { $match: { "product.active": true } }
    ]);
    if (!rows.length) return interaction.editReply({ content: "No verified orders yet — the leaderboard will appear once sales are independently verified." });
    return interaction.editReply({ content: "**Crystal Designs — Top Shirts**\n" + rows.map((x, i) => (i + 1) + ". **" + x.product.name + "** — " + x.verifiedOrders + " verified order(s)").join("\n") + "\n\nBased on bot-recorded verified orders, not Roblox sales data." });
  }

  if (root === "publish") {
    if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to publish listings." });
    const p = await getProduct(guildId, interaction.options.getString("product_id", true));
    if (!p) return interaction.editReply({ content: "Active product not found." });
    const cfg = await GuildConfig.findOne({ guildId });
    const forum = cfg?.forumChannelId ? await interaction.guild.channels.fetch(cfg.forumChannelId).catch(() => null) : null;
    if (!forum || forum.type !== ChannelType.GuildForum) return interaction.editReply({ content: "Set a valid Forum channel first with /setup forum_channel." });
    const thread = await forum.threads.create({ name: p.name.slice(0, 100), message: { embeds: [shirtEmbed(p)], components: [productButtons(p)], allowedMentions: { parse: [] } }, reason: "Crystal Designs product publication" });
    await event(guildId, "forum_published", interaction.user.id, p._id);
    await audit(guildId, interaction.user.id, "forum_published", String(p._id), { threadId: thread.id });
    return interaction.editReply({ content: "Published **" + p.name + "**: " + thread.url });
  }

  if (root === "order") {
    const id = interaction.options.getString(sub === "manual_verify" ? "order_id" : "product_id", true);
    if (sub === "submit") {
      const p = await getProduct(guildId, id);
      if (!p) return interaction.editReply({ content: "Active product not found." });
      let order = await Order.findOne({ guildId, productId: p._id, buyerId: interaction.user.id });
      if (!order) {
        try { order = await Order.create({ guildId, productId: p._id, buyerId: interaction.user.id }); }
        catch (e) {
          if (e.code !== 11000) throw e;
          order = await Order.findOne({ guildId, productId: p._id, buyerId: interaction.user.id });
        }
      }
      await event(guildId, "order_submitted", interaction.user.id, p._id);
      return interaction.editReply({ content: "Order recorded as **" + order.status + "**. This is not purchase verification. Roblox ownership alone cannot prove a transaction. A staff member must independently verify the purchase before a review is unlocked. Order ID: " + order._id });
    }
    if (sub === "status") {
      const p = await getProduct(guildId, id, false);
      if (!p) return interaction.editReply({ content: "Product not found." });
      const order = await Order.findOne({ guildId, productId: p._id, buyerId: interaction.user.id });
      if (!order) return interaction.editReply({ content: "No order found for that product." });
      return interaction.editReply({ content: "Order status: **" + order.status + "**" + (order.status === "verified" ? " (source: " + order.verificationSource + ")" : "") });
    }
    if (sub === "manual_verify") {
      if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to verify an order." });
      if (!productIdValid(id)) return interaction.editReply({ content: "Invalid order ID." });
      const note = cleanText(interaction.options.getString("note", true), 300);
      const order = await Order.findOneAndUpdate(
        { _id: id, guildId, status: "pending" },
        { $set: { status: "verified", verificationSource: "admin_manual", verifiedBy: interaction.user.id, verifiedAt: new Date(), note } },
        { new: true }
      );
      if (!order) {
        const existing = await Order.findOne({ _id: id, guildId });
        if (!existing) return interaction.editReply({ content: "Order not found." });
        return interaction.editReply({ content: "This order is already verified." });
      }
      await event(guildId, "order_verified", interaction.user.id, order.productId, { source: "admin_manual" });
      await audit(guildId, interaction.user.id, "order_manual_verified", id, { buyerId: order.buyerId, note });
      return interaction.editReply({ content: "Order marked **manually verified**. This is an administrator attestation, not automated Roblox verification." });
    }
  }

  if (root === "review") {
    const productId = interaction.options.getString("product_id", true);
    const p = await getProduct(guildId, productId, false);
    if (!p) return interaction.editReply({ content: "Product not found." });
    const order = await Order.findOne({ guildId, productId: p._id, buyerId: interaction.user.id, status: "verified" });
    if (!order) return interaction.editReply({ content: "A verified order is required before reviewing this shirt." });
    const cfg = await GuildConfig.findOne({ guildId });
    const channel = cfg?.reviewsChannelId ? await interaction.guild.channels.fetch(cfg.reviewsChannelId).catch(() => null) : null;
    if (!channel?.isTextBased()) return interaction.editReply({ content: "The review channel is not configured. Ask a server administrator to run /setup reviews_channel." });
    const rating = interaction.options.getInteger("rating", true);
    const reviewText = cleanText(interaction.options.getString("text") || "", 700);
    let review;
    try { review = await Review.create({ guildId, productId: p._id, buyerId: interaction.user.id, orderId: order._id, rating, text: reviewText }); }
    catch (e) { if (e.code === 11000) return interaction.editReply({ content: "You have already reviewed this shirt." }); throw e; }
    const embed = new EmbedBuilder().setColor(0x7c5cff).setTitle("New verified-buyer review")
      .setDescription(reviewText || "No written comment.")
      .addFields({ name: "Product", value: p.name, inline: true }, { name: "Rating", value: "⭐".repeat(rating) + " (" + rating + "/5)", inline: true }, { name: "Buyer", value: "<@" + interaction.user.id + ">", inline: true })
      .setFooter({ text: "Purchase verification: " + order.verificationSource });
    let msg;
    try {
      msg = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
      review.messageId = msg.id;
      await review.save();
    } catch (error) {
      await Review.deleteOne({ _id: review._id, guildId }).catch(() => {});
      throw error;
    }
    await event(guildId, "review_submitted", interaction.user.id, p._id);
    return interaction.editReply({ content: "Thanks — your review has been posted." });
  }

  if (root === "analytics" && sub === "panel") {
    if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to view the analytics panel." });
    const [totalOrders, verifiedOrders, pendingOrders, activeProducts, totalReviews, eventCounts, topProducts, recentEvents] = await Promise.all([
      Order.countDocuments({ guildId }),
      Order.countDocuments({ guildId, status: "verified" }),
      Order.countDocuments({ guildId, status: "pending" }),
      Product.countDocuments({ guildId, active: true }),
      Review.countDocuments({ guildId }),
      AnalyticsEvent.aggregate([
        { $match: { guildId, createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } },
        { $group: { _id: "$type", count: { $sum: 1 } } }
      ]),
      Order.aggregate([
        { $match: { guildId, status: "verified" } },
        { $group: { _id: "$productId", verifiedOrders: { $sum: 1 } } },
        { $sort: { verifiedOrders: -1 } }, { $limit: 5 },
        { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "product" } },
        { $unwind: "$product" }
      ]),
      AnalyticsEvent.find({ guildId }).sort({ createdAt: -1 }).limit(5).lean()
    ]);
    const count = type => eventCounts.find(x => x._id === type)?.count || 0;
    const topLines = topProducts.length
      ? topProducts.map((x, i) => (i + 1) + ". " + cleanText(x.product.name, 70) + " — " + x.verifiedOrders).join("\\n")
      : "No verified orders recorded yet.";
    const activityLabels = { catalog_request: "Shop opened", order_submitted: "Order submitted", order_verified: "Order verified", review_submitted: "Review posted", forum_published: "Listing published" };
    const activity = recentEvents.length
      ? recentEvents.map(x => (activityLabels[x.type] || "Marketplace event") + " • <t:" + Math.floor(new Date(x.createdAt).getTime() / 1000) + ":R>").join("\\n")
      : "No recent events.";
    const embed = new EmbedBuilder().setColor(0x7c5cff)
      .setTitle("Crystal Designs • Staff Analytics")
      .setDescription("Marketplace performance overview. Event metrics cover the last 30 days; order and product totals are all-time.")
      .addFields(
        { name: "Total orders", value: String(totalOrders), inline: true },
        { name: "Verified orders", value: String(verifiedOrders), inline: true },
        { name: "Pending orders", value: String(pendingOrders), inline: true },
        { name: "Active products", value: String(activeProducts), inline: true },
        { name: "Reviews", value: String(totalReviews), inline: true },
        { name: "30-day shop opens", value: String(count("catalog_request")), inline: true },
        { name: "30-day order submissions", value: String(count("order_submitted")), inline: true },
        { name: "30-day verified events", value: String(count("order_verified")), inline: true },
        { name: "30-day reviews", value: String(count("review_submitted")), inline: true },
        { name: "Top products • verified orders", value: topLines.slice(0, 1024), inline: false },
        { name: "Recent activity", value: activity.slice(0, 1024), inline: false }
      )
      .setFooter({ text: "Bot-observed data only • Not Roblox impressions, clicks, transactions or revenue." })
      .setTimestamp(new Date());
    return interaction.editReply({ embeds: [embed], ephemeral: true });
  }

  if (root === "analytics") {
    if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to view analytics." });
    const productId = sub === "product" ? interaction.options.getString("product_id", true) : null;
    const filter = { guildId, ...(productId ? { productId: productIdValid(productId) ? productId : null } : {}) };
    if (productId && !filter.productId) return interaction.editReply({ content: "Invalid product ID." });
    const counts = await AnalyticsEvent.aggregate([{ $match: filter }, { $group: { _id: "$type", count: { $sum: 1 } } }]);
    const labels = { catalog_request: "Catalog requests", order_submitted: "Order submissions", order_verified: "Verified orders", review_submitted: "Reviews submitted", forum_published: "Forum publications" };
    const lines = Object.keys(labels).map(k => labels[k] + ": **" + (counts.find(x => x._id === k)?.count || 0) + "**");
    return interaction.editReply({ content: (productId ? "Product analytics" : "Guild analytics") + "\n" + lines.join("\n") + "\n\nThese are bot-observed events, not Roblox views, clicks or sales." });
  }

  if (root === "premium") {
    if (interaction.user.id !== process.env.BOT_OWNER_ID) return interaction.editReply({ content: "Only the configured bot owner can use premium grant controls." });
    const user = interaction.options.getUser("user", true);
    if (sub === "grant") {
      await PremiumGrant.findOneAndUpdate({ guildId, userId: user.id }, { $set: { active: true, grantedBy: interaction.user.id }, $unset: { revokedBy: 1, revokedAt: 1 } }, { upsert: true, new: true });
      await audit(guildId, interaction.user.id, "premium_granted", user.id);
      return interaction.editReply({ content: "Premium granted to " + user.tag + "." });
    }
    await PremiumGrant.findOneAndUpdate({ guildId, userId: user.id }, { $set: { active: false, revokedBy: interaction.user.id, revokedAt: new Date() } }, { upsert: true, new: true });
    await audit(guildId, interaction.user.id, "premium_revoked", user.id);
    return interaction.editReply({ content: "Premium revoked for " + user.tag + "." });
  }

  if (root === "redeem") {
    if (sub === "create") {
      if (!isStaff(interaction)) return interaction.editReply({ content: "You need Manage Server to create codes." });
      const code = makeCode();
      const hours = interaction.options.getInteger("hours", true);
      await RedeemCode.create({ guildId, codeHash: hashCode(code), createdBy: interaction.user.id, expiresAt: new Date(Date.now() + hours * 3600000) });
      await audit(guildId, interaction.user.id, "redeem_code_created", undefined, { expiresInHours: hours });
      return interaction.editReply({ content: "Your one-use code (shown once):\n" + code + "\nExpires in " + hours + " hour(s). Keep it private." });
    }
    const code = interaction.options.getString("code", true);
    if (code.length < 20 || code.length > 80) return interaction.editReply({ content: "Invalid or expired code." });
    const redeemed = await RedeemCode.findOneAndUpdate(
      { guildId, codeHash: hashCode(code), redeemedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { redeemedBy: interaction.user.id, redeemedAt: new Date() } },
      { new: true }
    );
    if (!redeemed) return interaction.editReply({ content: "Invalid, expired or already-used code." });
    await PremiumGrant.findOneAndUpdate({ guildId, userId: interaction.user.id }, { $set: { active: true, grantedBy: redeemed.createdBy } }, { upsert: true, new: true });
    await audit(guildId, interaction.user.id, "redeem_code_used", String(redeemed._id));
    return interaction.editReply({ content: "Code accepted — premium is now active for you in this server." });
  }
}

async function handleButton(interaction) {
  if (!interaction.inGuild()) return interaction.reply({ content: "Use this button inside a server.", ephemeral: true });
  const match = /^crystal:verify:([a-f0-9]{24})$/i.exec(interaction.customId);
  if (!match) return;
  await interaction.deferReply({ ephemeral: true });
  const guildId = interaction.guildId;
  if (!rateLimit(guildId + ":" + interaction.user.id + ":verify", 5, 60000))
    return interaction.editReply({ content: "Please wait before trying to verify another order." });
  const product = await getProduct(guildId, match[1]);
  if (!product) return interaction.editReply({ content: "This shirt is no longer available." });
  let order = await Order.findOne({ guildId, productId: product._id, buyerId: interaction.user.id });
  if (!order) {
    try {
      order = await Order.create({ guildId, productId: product._id, buyerId: interaction.user.id });
    } catch (error) {
      if (error.code !== 11000) throw error;
      order = await Order.findOne({ guildId, productId: product._id, buyerId: interaction.user.id });
    }
  }
  if (order.status === "verified") {
    return interaction.editReply({ content: "Your order is already verified (" + order.verificationSource + "). You can now use /review for this shirt." });
  }
  await event(guildId, "order_submitted", interaction.user.id, product._id, { source: "listing_verify_button" });
  return interaction.editReply({
    content: "Your order request for **" + product.name + "** has been recorded.\nOrder ID: " + order._id + "\n\n**Status: Pending verification.** This button cannot confirm a Roblox purchase automatically. A server administrator must independently check the transaction and use /order manual_verify before you can review."
  });
}

module.exports = { commands, handle, handleButton };
