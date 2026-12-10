# Koti Browser MCP

Private Chrome-to-Cloudflare browser bridge, stored separately from the Bloxels importer.

## Live Worker

- Worker: `https://koti-browser-mcp.olgakolina71.workers.dev`
- MCP endpoint: `https://koti-browser-mcp.olgakolina71.workers.dev/mcp`
- Health: `https://koti-browser-mcp.olgakolina71.workers.dev/health`

The Worker script and Durable Object namespace are deployed. The workers.dev subdomain is enabled, and the `MCP_TOKEN` secret is bound to the Worker. The extension and MCP client must use the same token. If you do not know the existing value, replace the Secret in Cloudflare with a new value you choose and enter that same value in the extension and MCP client.

## Architecture

`MCP client -> Cloudflare Worker (/mcp) -> BrowserBridge Durable Object -> Chrome extension`

## Implemented

- Authenticated, stateless MCP Streamable HTTP JSON-RPC endpoint at `/mcp`.
- Durable Object WebSocket bridge at `/extension/connect`.
- Health endpoint at `/health`.
- Chrome extension setup popup.
- Full extension dashboard: overview, tab manager, permissions, activity log, settings.
- Browser tools: list tabs, open an HTTP(S) tab, read page text, click ordinary visible buttons, and enter text into ordinary visible fields after per-site permission.
- Tab URLs are shown without query strings or fragments.
- Page reading blocks pages with password, email, payment-card, or verification-code fields and redacts visible email addresses.

## Not available

- Form submission, purchases, sending messages, account changes, and clicks on sensitive action buttons.
- Screenshot capture.
- Reading cookies, passwords, payment data, or verification codes.

## Add the private token

In Cloudflare Dashboard, open **Workers & Pages → koti-browser-mcp → Settings → Variables and Secrets**.

Create a variable with:
- Name: `MCP_TOKEN`
- Type: **Secret**
- Value: a long random 64-character hexadecimal token.

Save it as a Secret, not a plain-text variable. Do not put the value in GitHub.

Then open the Chrome extension dashboard and enter:
- Worker URL: `https://koti-browser-mcp.olgakolina71.workers.dev`
- Access token: the same `MCP_TOKEN` value.

For your MCP client, use:
- URL: `https://koti-browser-mcp.olgakolina71.workers.dev/mcp`
- Header: `Authorization: Bearer YOUR_MCP_TOKEN`

## Install the extension

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select this repository's `koti-browser-mcp/extension` folder.
5. Open the extension settings and enter the Worker URL and secret.

Grant site-reading access only to websites you choose. Test with non-sensitive pages first.


## Click and type safety (v0.3.0)

- `browser.page.click` can click only a visible button or role=button element; links and form-submit controls are not supported.
- Buttons with labels suggesting sending, buying, payment, deletion, transfer, logout, confirmation or account changes are blocked.
- `browser.page.type` can enter up to 2000 characters into a visible text, search, URL field or textarea.
- Password, email, phone, payment and verification-code fields are blocked.
- Typing never submits a form. The user must still explicitly grant permission for each site.
