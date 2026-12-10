# Koti Browser MCP

Private browser-control bridge for a Chrome extension and a Cloudflare Worker.

This project is kept in its own folder so the existing Bloxels importer remains untouched.

## Planned architecture

`MCP client -> Cloudflare Worker (/mcp) -> Durable Object WebSocket bridge -> Chrome extension`

## Planned endpoints

- `GET /health` — service health
- `POST /mcp` — MCP Streamable HTTP endpoint
- `/extension/connect` — outbound extension connection

## Security requirements

- Private pairing; never commit tokens or secrets.
- Read-only access is the default.
- Clicks and text entry stay disabled until explicitly enabled by the user.
- Request site-specific host permissions only after a user action.
- Never read cookies, passwords, payment data, or one-time codes.
- Block password, email, payment, and verification-code fields.
- No automated form submission, purchases, message sending, or account changes.
- Screenshots are limited to the currently visible tab.

## Current status

Initial project scaffold only. The Worker/extension bridge and the management dashboard still need implementation and end-to-end testing before this can be deployed or used.

## Deployment target

Cloudflare Workers on the free tier with a `workers.dev` address. See `wrangler.toml` and `package.json` for the initial setup.
