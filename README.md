# mcp-plugin-calc

1-click Cloudflare Workers plugin for [mcp-core](https://github.com/mdesenfants/mcp-core): safe recursive-descent math evaluator (no `eval`), unit converter, recipe/workshop ratio scaler with fraction approximations, date & 5-field cron calculator, and Web Crypto UUID/token/SHA hash generator.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/mdesenfants/mcp-plugin-calc)

## MCP Tools

- `calc_eval` — Safe expression evaluator (`+ - * / ^ %`, trig, logs, constants)
- `calc_convert` — Length, mass, volume, temperature, speed, pressure, and data units
- `calc_scale` — Recipe/ratio scaler with imperial/kitchen fraction approximations
- `calc_date` — Date diffs, duration addition, and next UTC runs for 5-field cron schedules
- `calc_id_hash` — Cryptographic UUIDs, random tokens, and SHA-1/256/384/512 digests

## Endpoints

| Endpoint | Purpose |
| :--- | :--- |
| `POST /mcp` | MCP JSON-RPC 2.0 endpoint |
| `GET /calc/health` | Service health & tool inventory |
| `GET /.well-known/mcp-plugin.json` | Auto-discovery manifest for `mcp-core` |
| `POST /register` | Explicitly register with `CORE_ROUTER_URL` |
