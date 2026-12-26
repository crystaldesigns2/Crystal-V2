# Crystal-V2

Crystal Designs is a Discord-first marketplace bot for **Roblox classic shirts**, with Robux-only listings.

## Features

- Discord slash-command marketplace and product management, including editable and featured listings.
- Searchable catalogue with newest, featured and price sorting.
- Personal wishlists with add, remove and list commands.
- Private customer dashboard with order status totals, wishlist/review counts and recent order history.
- Staff-only analytics panel with all-time order/product totals, 30-day event metrics, top products and recent activity.
- Verified-order product leaderboard.
- Publish rich product cards into a Discord Forum channel with product image plus **Order** (opens the Roblox catalog listing) and **Verify** (registers the buyer's pending order) buttons.
- Guild-scoped MongoDB data for products, orders, reviews, settings, analytics and premium grants.
- Reviews require a verified order; one review per buyer per product.
- Analytics count only observable bot events (catalog requests, order submissions, verified orders, reviews and forum publications). They are not Roblox impressions, clicks or sales reports.
- Owner-only premium grant/revoke commands with audit records.
- Random, expiring, one-use redemption codes stored as SHA-256 hashes.
- Permission checks, per-user command rate limits, validation and secret-safe logging.

## Purchase verification — important

Roblox ownership is **not** proof that a buyer purchased through a particular seller. Crystal-V2 does not claim to automatically verify Roblox purchases. An order remains pending unless an authorized server administrator records a clearly labelled **manual verification** after checking evidence outside the bot. No trusted Roblox transaction adapter is included in this version. Manual verification is audited and is not represented as automatic Roblox verification.

No review can be submitted for a pending order. Use manual verification only after independently confirming the transaction.

## Requirements

- Node.js 20.11+
- MongoDB
- Discord application/bot with bot and applications.commands scopes.
- Bot permissions: View Channels, Send Messages, Send Messages in Threads, Embed Links, Read Message History and Create Public Threads.

## Setup

1. Create a Discord application and bot in the Discord Developer Portal.
2. Copy .env.example to .env and fill in DISCORD_TOKEN, DISCORD_CLIENT_ID, BOT_OWNER_ID and MONGODB_URI.
3. Install dependencies with npm install.
4. Register slash commands with npm run deploy.
5. Start with npm start.

For development, set GUILD_IDS to comma-separated server IDs so commands register immediately in those servers. If unset, commands are registered globally.

## First-time Discord setup

- Run /setup and select the channel where public reviews should be posted.
- Set the Forum channel with /setup forum_channel.
- Add a classic shirt with /product add. Supply a positive Roblox catalog asset ID, Robux price and HTTPS image URL.
- Run /publish to publish a product to the configured Forum channel.
- Buyers use /order submit to create a pending order. A server administrator may use /order manual_verify only after independently checking the transaction.
- Verified buyers use /review to submit one review for that product.

## Commands

- /setup reviews_channel, /setup forum_channel
- /product add, /product list, /product archive, /product edit, /product feature
- /shop (search and sorting), /wishlist add/remove/list, /dashboard, /leaderboard, /publish
- /order submit, /order status, /order manual_verify
- /review
- /analytics panel, /analytics overview, /analytics product
- /premium grant, /premium revoke (bot owner only)
- /redeem create, /redeem use

## Data and security

All marketplace records are scoped by Discord guild. The bot token is never stored in source control. Redemption codes are shown once at creation and only hashes are stored. Use a least-privilege MongoDB account and back up the database.

## Current limitations

- No Roblox checkout or purchase API integration is configured. Automatic purchase verification is deliberately unavailable until a trusted provider is implemented.
- Metrics are limited to events visible to this Discord bot.
- The bot does not transfer Roblox assets or Robux; it lists seller-provided catalog links only.
