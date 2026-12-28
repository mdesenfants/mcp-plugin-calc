# mcp-plugin-calc

1-click Cloudflare Workers plugin for [mcp-core](https://github.com/mdesenfants/mcp-core): safe recursive-descent math evaluator (no `eval`), unit converter, recipe/workshop ratio scaler with fraction approximations, date & 5-field cron calculator, and Web Crypto UUID/token/SHA hash generator.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/mdesenfants/mcp-plugin-calc)

## Why It Exists (LLM Guardrail)

Tokenized models slip on multi-step arithmetic, unit/temperature conversions, cron schedules, and cryptographic randomness. This plugin provides deterministic edge primitives.

## MCP Tools & Examples

- `calc_eval` — `{"expression":"(12.5 * 4) + sqrt(144)"}`
- `calc_convert` — `{"value":180,"from":"c","to":"f"}`
- `calc_scale` — `{"factor":1.5,"items":[{"name":"flour","amount":2,"unit":"cup"}]}`
- `calc_date` — `{"mode":"cron","cron":"0 6 * * 1-5","count":3}`
- `calc_id_hash` — `{"action":"token","length":32,"charset":"hex"}`

## Endpoints

| Endpoint | Purpose |
| :--- | :--- |
| `POST /mcp` | MCP JSON-RPC 2.0 endpoint |
| `GET /calc/health` | Service health & tool inventory |
| `GET /.well-known/mcp-plugin.json` | Auto-discovery manifest for `mcp-core` |
| `POST /register` | Explicitly register with `CORE_ROUTER_URL` |
