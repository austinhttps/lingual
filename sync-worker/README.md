# Lingual Sync Worker (Optional)

A lightweight Cloudflare Worker + KV endpoint for syncing `LingualState` across desktop and mobile devices.

## Setup

1. Create a KV namespace:
   ```bash
   npx wrangler kv namespace create LINGUAL_SYNC_KV
   ```
2. Paste the returned `id` into `sync-worker/wrangler.jsonc`.
3. Deploy:
   ```bash
   npx wrangler deploy
   ```
4. In Lingual **Settings → Optional Cloud Sync**, enter your Worker URL and a private passphrase/token, then click **Push to Cloud** or **Pull & Merge**.
