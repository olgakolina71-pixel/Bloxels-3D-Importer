# Koti Browser MCP

Private Chrome-to-Cloudflare browser bridge, stored separately from the Bloxels importer.

## Architecture

`MCP client -> Cloudflare Worker (/mcp) -> BrowserBridge Durable Object -> Chrome extension`

## Implemented in this version

- Authenticated, stateless MCP Streamable HTTP JSON-RPC endpoint at `/mcp`.
- Durable Object WebSocket bridge at `/extension/connect`.
- Health endpoint at `/health`.
- Chrome extension setup popup with Worker URL and access-token fields.
- Browser tools: list tabs, open an HTTP(S) tab, read page text after per-site permission.
- Page reading blocks pages containing password, payment-card, or one-time-code fields.

## Not implemented

- Clicks, typing, form submission, purchases, sending messages, and account changes.
- Screenshot capture.
- Automatic pairing-code enrollment.
- Full dashboard with overview, tab manager, permissions, activity log, and settings.

These are intentionally not exposed in this version. Browser actions beyond listing/opening tabs and explicitly permitted page reading are not available.

## Security

- Set a long random `MCP_TOKEN` as a Cloudflare Worker secret. Never commit it to GitHub.
- The same token authenticates MCP requests and the extension WebSocket handshake.
- The extension stores the token in Chrome local extension storage.
- Grant page-reading permission only for sites you choose, using the extension popup.
- The extension does not read cookies or browser passwords.

## Cloudflare setup

From this directory:

1. Install Node.js 22 or later.
2. Run `npm install`.
3. Set the secret: `npx wrangler secret put MCP_TOKEN`. Use a long random token (at least 32 random bytes, encoded as hex).
4. Deploy: `npm run deploy`.
5. Open `https://YOUR-WORKER.workers.dev/health` and confirm that setup is ready.
6. In Chrome, open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the `extension` folder.
7. Open the extension popup and enter the Worker URL and the same token.

The MCP endpoint is `https://YOUR-WORKER.workers.dev/mcp`. Configure your MCP client to send `Authorization: Bearer YOUR_MCP_TOKEN`.

## Important

This is an initial implementation. Test it with non-sensitive pages first. The code has not yet been deployed to your Cloudflare account or end-to-end tested in your browser.
