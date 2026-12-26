const mongoose = require("mongoose");
const { Schema } = mongoose;
const opts = { timestamps: true, minimize: false };

const Product = mongoose.model("Product", new Schema({
  guildId: { type: String, required: true, index: true },
  name: { type: String, required: true, maxlength: 90 },
  description: { type: String, default: "", maxlength: 900 },
  assetId: { type: String, required: true },
  price: { type: Number, required: true, min: 1 },
  imageUrl: { type: String, required: true },
  active: { type: Boolean, default: true },
  featured: { type: Boolean, default: false },
  createdBy: { type: String, required: true }
}, opts).index({ guildId: 1, assetId: 1 }, { unique: true }));

const GuildConfig = mongoose.model("GuildConfig", new Schema({
  guildId: { type: String, required: true, unique: true },
  reviewsChannelId: String, forumChannelId: String
}, opts));

const Order = mongoose.model("Order", new Schema({
  guildId: { type: String, required: true, index: true },
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  buyerId: { type: String, required: true },
  status: { type: String, enum: ["pending", "verified"], default: "pending" },
  verificationSource: { type: String, enum: ["none", "admin_manual", "trusted_provider"], default: "none" },
  verifiedBy: String, verifiedAt: Date, note: { type: String, maxlength: 300, default: "" }
}, opts).index({ guildId: 1, productId: 1, buyerId: 1 }, { unique: true }));

const Review = mongoose.model("Review", new Schema({
  guildId: { type: String, required: true, index: true },
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  buyerId: { type: String, required: true },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  text: { type: String, maxlength: 700, default: "" }, messageId: String
}, opts).index({ guildId: 1, productId: 1, buyerId: 1 }, { unique: true }));

const AnalyticsEvent = mongoose.model("AnalyticsEvent", new Schema({
  guildId: { type: String, required: true, index: true },
  productId: { type: Schema.Types.ObjectId, ref: "Product" },
  type: { type: String, required: true, enum: ["catalog_request", "order_submitted", "order_verified", "review_submitted", "forum_published"] },
  actorId: String, metadata: { type: Schema.Types.Mixed, default: {} }
}, opts));

const PremiumGrant = mongoose.model("PremiumGrant", new Schema({
  guildId: { type: String, required: true, index: true },
  userId: { type: String, required: true }, grantedBy: { type: String, required: true },
  active: { type: Boolean, default: true }, revokedBy: String, revokedAt: Date
}, opts).index({ guildId: 1, userId: 1 }, { unique: true }));

const RedeemCode = mongoose.model("RedeemCode", new Schema({
  guildId: { type: String, required: true, index: true },
  codeHash: { type: String, required: true, unique: true },
  createdBy: { type: String, required: true }, expiresAt: { type: Date, required: true },
  redeemedBy: String, redeemedAt: Date
}, opts));

const Wishlist = mongoose.model("Wishlist", new Schema({
  guildId: { type: String, required: true, index: true },
  userId: { type: String, required: true },
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true }
}, opts).index({ guildId: 1, userId: 1, productId: 1 }, { unique: true }));

const AuditLog = mongoose.model("AuditLog", new Schema({
  guildId: { type: String, required: true, index: true },
  actorId: { type: String, required: true }, action: { type: String, required: true },
  targetId: String, details: { type: Schema.Types.Mixed, default: {} }
}, opts));

module.exports = { Product, GuildConfig, Order, Review, AnalyticsEvent, PremiumGrant, RedeemCode, AuditLog, Wishlist };
