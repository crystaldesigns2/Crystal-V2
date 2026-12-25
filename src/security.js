const crypto = require("node:crypto");
const buckets = new Map();
function rateLimit(key, limit = 8, windowMs = 60000) {
  const now = Date.now();
  const recent = (buckets.get(key) || []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) return false;
  recent.push(now); buckets.set(key, recent);
  if (buckets.size > 5000) for (const [k, stamps] of buckets) if (!stamps.length || now - stamps[stamps.length - 1] > windowMs) buckets.delete(k);
  return true;
}
function hashCode(code) { return crypto.createHash("sha256").update(code.trim().toUpperCase()).digest("hex"); }
function makeCode() { return crypto.randomBytes(24).toString("base64url").toUpperCase(); }
function validAssetId(value) { return /^\\d{1,15}$/.test(String(value)) && BigInt(value) > 0n; }
function validImageUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; }
  catch { return false; }
}
function cleanText(value, max) { return String(value ?? "").replace(/[\\u0000-\\u001f\\u007f]/g, "").trim().slice(0, max); }
module.exports = { rateLimit, hashCode, makeCode, validAssetId, validImageUrl, cleanText };
