// ============================================================================
// Feature Worker: mcp-plugin-calc (v1.0.0)
// Stateless edge utilities: safe math, unit conversion, recipe/ratio scaling,
// date/cron math, and Web Crypto UUID/token/hashing.
// ============================================================================

const SERVICE_INFO = { name: "mcp-plugin-calc", version: "1.0.0" };

// ----------------------------------------------------------------------------
// 1. Safe Recursive-Descent Math Evaluator (No eval / Function)
// ----------------------------------------------------------------------------
const MATH_CONSTS = { pi: Math.PI, e: Math.E, tau: Math.PI * 2 };
const MATH_FUNCS = {
  sqrt: (a) => Math.sqrt(a),
  abs: (a) => Math.abs(a),
  round: (a, d = 0) => { const f = Math.pow(10, d); return Math.round(a * f) / f; },
  floor: (a) => Math.floor(a),
  ceil: (a) => Math.ceil(a),
  sin: (a) => Math.sin(a),
  cos: (a) => Math.cos(a),
  tan: (a) => Math.tan(a),
  log: (a) => Math.log10(a),
  ln: (a) => Math.log(a),
  pow: (a, b) => Math.pow(a, b),
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
};

function evalMath(expr) {
  const s = String(expr || "").trim();
  if (!s || s.length > 500) throw new Error("Expression must be 1-500 characters.");
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let num = "";
      while (i < s.length && /[0-9.eE]/.test(s[i])) {
        if ((s[i] === "e" || s[i] === "E") && (s[i + 1] === "+" || s[i + 1] === "-")) {
          num += s[i] + s[i + 1];
          i += 2;
        } else {
          num += s[i++];
        }
      }
      const val = Number(num);
      if (Number.isNaN(val)) throw new Error("Invalid number: " + num);
      tokens.push({ type: "num", val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = "";
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) id += s[i++];
      tokens.push({ type: "id", val: id.toLowerCase() });
      continue;
    }
    if ("+-*/^%(),".includes(ch)) {
      tokens.push({ type: "op", val: ch });
      i++;
      continue;
    }
    throw new Error("Unexpected character: " + ch);
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr() {
    let left = parseTerm();
    while (peek()?.type === "op" && (peek().val === "+" || peek().val === "-")) {
      const op = next().val;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    while (peek()?.type === "op" && (peek().val === "*" || peek().val === "/" || peek().val === "%")) {
      const op = next().val;
      const right = parseUnary();
      if (op === "*") left *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Division by zero");
        left /= right;
      } else left %= right;
    }
    return left;
  }

  function parseUnary() {
    if (peek()?.type === "op" && (peek().val === "+" || peek().val === "-")) {
      const op = next().val;
      const val = parseUnary();
      return op === "-" ? -val : val;
    }
    return parsePower();
  }

  function parsePower() {
    const base = parsePrimary();
    if (peek()?.type === "op" && peek().val === "^") {
      next();
      return Math.pow(base, parseUnary());
    }
    return base;
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error("Unexpected end of expression");
    if (t.type === "num") { next(); return t.val; }
    if (t.type === "id") {
      next();
      if (peek()?.type === "op" && peek().val === "(") {
        next();
        const fn = MATH_FUNCS[t.val];
        if (!fn) throw new Error("Unknown function: " + t.val);
        const args = [];
        if (!(peek()?.type === "op" && peek().val === ")")) {
          args.push(parseExpr());
          while (peek()?.type === "op" && peek().val === ",") {
            next();
            args.push(parseExpr());
          }
        }
        if (next()?.val !== ")") throw new Error("Missing closing parenthesis");
        return fn(...args);
      }
      if (t.val in MATH_CONSTS) return MATH_CONSTS[t.val];
      throw new Error("Unknown identifier: " + t.val);
    }
    if (t.type === "op" && t.val === "(") {
      next();
      const val = parseExpr();
      if (next()?.val !== ")") throw new Error("Missing closing parenthesis");
      return val;
    }
    throw new Error("Unexpected token: " + t.val);
  }

  const result = parseExpr();
  if (pos < tokens.length) throw new Error("Unexpected trailing token: " + tokens[pos].val);
  if (!Number.isFinite(result)) throw new Error("Result is not finite");
  return result;
}

// ----------------------------------------------------------------------------
// 2. Unit Converter
// ----------------------------------------------------------------------------
const UNIT_ALIASES = {
  millimeter: "mm", millimeters: "mm", centimeter: "cm", centimeters: "cm",
  meter: "m", meters: "m", kilometer: "km", kilometers: "km",
  inch: "in", inches: "in", foot: "ft", feet: "ft", yard: "yd", yards: "yd", mile: "mi", miles: "mi",
  milligram: "mg", milligrams: "mg", gram: "g", grams: "g", kilogram: "kg", kilograms: "kg",
  ounce: "oz", ounces: "oz", pound: "lb", pounds: "lb", lbs: "lb",
  milliliter: "ml", milliliters: "ml", liter: "l", liters: "l",
  teaspoon: "tsp", teaspoons: "tsp", tablespoon: "tbsp", tablespoons: "tbsp",
  "fl oz": "floz", "fl.oz": "floz", cups: "cup", pint: "pt", pints: "pt",
  quart: "qt", quarts: "qt", gallon: "gal", gallons: "gal",
  celsius: "c", fahrenheit: "f", kelvin: "k",
  byte: "b", bytes: "b", kilobyte: "kb", megabyte: "mb", gigabyte: "gb", terabyte: "tb",
  knot: "kt", knots: "kt", "km/h": "kph", "m/s": "mps",
};

const LINEAR_UNITS = {
  length:   { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
  mass:     { mg: 0.001, g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 },
  volume:   { ml: 1, l: 1000, tsp: 4.92892159375, tbsp: 14.78676478125, floz: 29.5735295625, cup: 236.5882365, pt: 473.176473, qt: 946.352946, gal: 3785.411784 },
  speed:    { mps: 1, kph: 0.2777777778, mph: 0.44704, kt: 0.5144444444 },
  pressure: { pa: 1, kpa: 1000, bar: 100000, psi: 6894.757293168 },
  data:     { b: 1, kb: 1024, mb: 1048576, gb: 1073741824, tb: 1099511627776 },
};

function normUnit(u) {
  const key = String(u || "").trim().toLowerCase();
  return UNIT_ALIASES[key] || key;
}

function convertUnit(value, fromRaw, toRaw) {
  const v = Number(value);
  if (!Number.isFinite(v)) throw new Error("Value must be a finite number.");
  const from = normUnit(fromRaw);
  const to = normUnit(toRaw);

  const temps = ["c", "f", "k"];
  if (temps.includes(from) && temps.includes(to)) {
    let c = from === "c" ? v : from === "f" ? (v - 32) * (5 / 9) : v - 273.15;
    let out = to === "c" ? c : to === "f" ? c * (9 / 5) + 32 : c + 273.15;
    return { category: "temperature", from, to, input: v, result: Number(out.toFixed(6)) };
  }

  for (const [cat, table] of Object.entries(LINEAR_UNITS)) {
    if (from in table && to in table) {
      const out = (v * table[from]) / table[to];
      return { category: cat, from, to, input: v, result: Number(out.toPrecision(10)) };
    }
  }
  throw new Error("Unsupported or incompatible units: " + fromRaw + " -> " + toRaw);
}

// ----------------------------------------------------------------------------
// 3. Recipe / Workshop Ratio Scaler
// ----------------------------------------------------------------------------
function toNearestFraction(val) {
  const whole = Math.floor(val);
  const frac = val - whole;
  if (frac < 0.03) return String(whole);
  const fracs = [[1, 8], [1, 4], [1, 3], [3, 8], [1, 2], [5, 8], [2, 3], [3, 4], [7, 8]];
  let best = null, bestDiff = Infinity;
  for (const [n, d] of fracs) {
    const diff = Math.abs(frac - n / d);
    if (diff < bestDiff) { bestDiff = diff; best = n + "/" + d; }
  }
  if (1 - frac < bestDiff) return String(whole + 1);
  return whole > 0 ? whole + " " + best : best;
}

function scaleItems(args) {
  let factor = Number(args.factor);
  if (!Number.isFinite(factor) || factor <= 0) {
    const fromY = Number(args.from_yield);
    const toY = Number(args.to_yield);
    if (Number.isFinite(fromY) && fromY > 0 && Number.isFinite(toY) && toY > 0) {
      factor = toY / fromY;
    } else {
      throw new Error("Provide a positive factor or both from_yield and to_yield.");
    }
  }
  if (!Array.isArray(args.items) || args.items.length === 0) {
    throw new Error("Provide a non-empty items array.");
  }
  const fracUnits = new Set(["tsp", "tbsp", "cup", "in", "ft"]);
  const scaled = args.items.map((item) => {
    const amt = Number(item.amount);
    if (!Number.isFinite(amt)) throw new Error("Invalid amount for " + item.name);
    const next = Number((amt * factor).toFixed(3));
    const unit = item.unit ? String(item.unit) : "";
    const out = { name: String(item.name || "item"), original: amt, scaled: next, unit };
    if (fracUnits.has(normUnit(unit))) out.approx_fraction = toNearestFraction(next);
    return out;
  });
  return { factor: Number(factor.toFixed(4)), items: scaled };
}

// ----------------------------------------------------------------------------
// 4. Date Math & 5-Field Cron Next-Run Calculator
// ----------------------------------------------------------------------------
function parseCronField(field, min, max) {
  const allowed = new Set();
  for (const part of String(field).split(",")) {
    const [rangePart, stepPart] = part.split("/");
    const step = stepPart ? Number(stepPart) : 1;
    if (!Number.isInteger(step) || step <= 0) throw new Error("Invalid cron step: " + part);
    let start = min, end = max;
    if (rangePart !== "*") {
      if (rangePart.includes("-")) {
        const [a, b] = rangePart.split("-").map(Number);
        start = a; end = b;
      } else {
        start = Number(rangePart);
        end = stepPart ? max : start;
      }
    }
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < min || end > max || start > end) {
      throw new Error("Invalid cron range: " + part);
    }
    for (let v = start; v <= end; v += step) allowed.add(v);
  }
  return allowed;
}

function nextCronRuns(expr, count = 5, fromIso) {
  const fields = String(expr || "").trim().split(/\s+/);
  if (fields.length !== 5) throw new Error("Cron must have 5 fields: min hour dom mon dow");
  const mins = parseCronField(fields[0], 0, 59);
  const hours = parseCronField(fields[1], 0, 23);
  const doms = parseCronField(fields[2], 1, 31);
  const mons = parseCronField(fields[3], 1, 12);
  const dows = parseCronField(fields[4], 0, 6);

  const n = Math.min(10, Math.max(1, Number(count) || 5));
  const cur = fromIso ? new Date(fromIso) : new Date();
  if (Number.isNaN(cur.getTime())) throw new Error("Invalid start date.");
  cur.setUTCSeconds(0, 0);
  cur.setUTCMinutes(cur.getUTCMinutes() + 1);

  const runs = [];
  const limitMs = cur.getTime() + 366 * 86400 * 1000;
  let guard = 0;
  while (runs.length < n && cur.getTime() <= limitMs && guard++ < 600000) {
    if (!mons.has(cur.getUTCMonth() + 1)) {
      cur.setUTCMonth(cur.getUTCMonth() + 1, 1);
      cur.setUTCHours(0, 0, 0, 0);
      continue;
    }
    if (!doms.has(cur.getUTCDate()) || !dows.has(cur.getUTCDay())) {
      cur.setUTCDate(cur.getUTCDate() + 1);
      cur.setUTCHours(0, 0, 0, 0);
      continue;
    }
    if (!hours.has(cur.getUTCHours())) {
      cur.setUTCHours(cur.getUTCHours() + 1, 0, 0, 0);
      continue;
    }
    if (!mins.has(cur.getUTCMinutes())) {
      cur.setUTCMinutes(cur.getUTCMinutes() + 1, 0, 0);
      continue;
    }
    runs.push(cur.toISOString());
    cur.setUTCMinutes(cur.getUTCMinutes() + 1, 0, 0);
  }
  return runs;
}

function handleDate(args) {
  const mode = args.mode || "diff";
  if (mode === "cron") {
    return { expression: args.cron, timezone: "UTC", next_runs: nextCronRuns(args.cron, args.count, args.start) };
  }
  if (mode === "add") {
    const base = args.start ? new Date(args.start) : new Date();
    if (Number.isNaN(base.getTime())) throw new Error("Invalid start date.");
    const ms =
      (Number(args.days) || 0) * 86400000 +
      (Number(args.hours) || 0) * 3600000 +
      (Number(args.minutes) || 0) * 60000;
    const out = new Date(base.getTime() + ms);
    return { start: base.toISOString(), result_utc: out.toISOString(), unix_seconds: Math.floor(out.getTime() / 1000) };
  }
  const d1 = new Date(args.start);
  const d2 = args.end ? new Date(args.end) : new Date();
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) throw new Error("Invalid start or end date.");
  const diffMs = d2.getTime() - d1.getTime();
  return {
    start: d1.toISOString(),
    end: d2.toISOString(),
    days: Number((diffMs / 86400000).toFixed(4)),
    hours: Number((diffMs / 3600000).toFixed(3)),
    minutes: Math.round(diffMs / 60000),
  };
}

// ----------------------------------------------------------------------------
// 5. Web Crypto UUID, Random Tokens, and Digests
// ----------------------------------------------------------------------------
async function handleIdHash(args) {
  const action = args.action || "uuid";
  if (action === "uuid") {
    const count = Math.min(20, Math.max(1, Number(args.count) || 1));
    const uuids = Array.from({ length: count }, () => crypto.randomUUID());
    return { action: "uuid", uuids };
  }
  if (action === "token") {
    const len = Math.min(128, Math.max(8, Number(args.length) || 32));
    const sets = {
      alnum: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
      hex: "0123456789abcdef",
      base64url: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",
      symbols: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*-_+=?",
    };
    const chars = sets[args.charset] || sets.alnum;
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    let token = "";
    for (let i = 0; i < len; i++) token += chars[bytes[i] % chars.length];
    return { action: "token", length: len, charset: args.charset || "alnum", token };
  }
  if (action === "hash") {
    if (args.text === undefined) throw new Error("Missing required parameter: text");
    const algo = ["SHA-256", "SHA-384", "SHA-512", "SHA-1"].includes(args.algorithm) ? args.algorithm : "SHA-256";
    const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(String(args.text)));
    const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    return { action: "hash", algorithm: algo, hex };
  }
  throw new Error("Unknown action: " + action);
}

// ----------------------------------------------------------------------------
// 6. MCP Tool Definitions & Handler
// ----------------------------------------------------------------------------
const TOOLS = {
  calc_eval: {
    definition: {
      name: "calc_eval",
      description: "Evaluate a mathematical expression safely on Cloudflare Edge (+, -, *, /, ^, %, parentheses, pi, e, sqrt, abs, round, floor, ceil, sin, cos, tan, log, ln, pow, min, max).",
      inputSchema: {
        type: "object",
        properties: {
          expression: { type: "string", description: "Math expression to evaluate, e.g. '(12.5 * 4) + sqrt(144)'." },
        },
        required: ["expression"],
      },
    },
    handler: async (args) => {
      const value = evalMath(args.expression);
      return { content: [{ type: "text", text: JSON.stringify({ expression: args.expression, result: value }) }] };
    },
  },
  calc_convert: {
    definition: {
      name: "calc_convert",
      description: "Convert values between length, mass, volume, temperature, speed, pressure, and data units.",
      inputSchema: {
        type: "object",
        properties: {
          value: { type: "number", description: "Numeric value to convert." },
          from: { type: "string", description: "Source unit (e.g. mm, in, ft, g, lb, ml, cup, c, f, psi, bar, gb)." },
          to: { type: "string", description: "Target unit." },
        },
        required: ["value", "from", "to"],
      },
    },
    handler: async (args) => {
      const res = convertUnit(args.value, args.from, args.to);
      return { content: [{ type: "text", text: JSON.stringify(res) }] };
    },
  },
  calc_scale: {
    definition: {
      name: "calc_scale",
      description: "Scale a recipe or workshop mix ratio by a factor or from_yield -> to_yield, with fraction approximations for kitchen/imperial units.",
      inputSchema: {
        type: "object",
        properties: {
          factor: { type: "number", description: "Direct multiplier (e.g. 1.5 or 0.5)." },
          from_yield: { type: "number", description: "Original yield (alternative to factor)." },
          to_yield: { type: "number", description: "Desired yield (alternative to factor)." },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                amount: { type: "number" },
                unit: { type: "string" },
              },
              required: ["name", "amount"],
            },
          },
        },
        required: ["items"],
      },
    },
    handler: async (args) => {
      const res = scaleItems(args);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    },
  },
  calc_date: {
    definition: {
      name: "calc_date",
      description: "Calculate date differences (mode='diff'), add/subtract durations (mode='add'), or list the next UTC runs of a 5-field cron expression (mode='cron').",
      inputSchema: {
        type: "object",
        properties: {
          mode: { type: "string", enum: ["diff", "add", "cron"], default: "diff" },
          start: { type: "string", description: "ISO-8601 start date/time (defaults to now for add/cron)." },
          end: { type: "string", description: "ISO-8601 end date/time (for diff; defaults to now)." },
          days: { type: "number", description: "Days to add/subtract (mode='add')." },
          hours: { type: "number", description: "Hours to add/subtract (mode='add')." },
          minutes: { type: "number", description: "Minutes to add/subtract (mode='add')." },
          cron: { type: "string", description: "5-field cron expression (mode='cron'), e.g. '0 6 * * 1-5'." },
          count: { type: "number", default: 5, description: "Number of upcoming cron runs (1-10)." },
        },
      },
    },
    handler: async (args) => {
      const res = handleDate(args);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    },
  },
  calc_id_hash: {
    definition: {
      name: "calc_id_hash",
      description: "Generate cryptographically secure UUIDs, random tokens/passwords, or SHA-256/384/512/1 hashes using Web Crypto.",
      inputSchema: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["uuid", "token", "hash"], default: "uuid" },
          count: { type: "number", default: 1, description: "Number of UUIDs (1-20)." },
          length: { type: "number", default: 32, description: "Token length (8-128)." },
          charset: { type: "string", enum: ["alnum", "hex", "base64url", "symbols"], default: "alnum" },
          text: { type: "string", description: "Input text to hash (action='hash')." },
          algorithm: { type: "string", enum: ["SHA-256", "SHA-384", "SHA-512", "SHA-1"], default: "SHA-256" },
        },
      },
    },
    handler: async (args) => {
      const res = await handleIdHash(args);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    },
  },
};

const jsonRpc = (id, body) =>
  new Response(JSON.stringify({ jsonrpc: "2.0", id, ...body }), {
    headers: { "Content-Type": "application/json", "X-MCP-Route": "mcp-plugin-calc" },
  });

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/health" || url.pathname === "/calc/health") {
      return new Response(JSON.stringify({ status: "ok", service: SERVICE_INFO, tools: Object.keys(TOOLS) }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.pathname === "/mcp" && request.method === "POST") {
      let rpc;
      try { rpc = await request.json(); } catch { return jsonRpc(null, { error: { code: -32700, message: "Invalid JSON" } }); }
      const { id, method, params } = rpc;
      if (method === "ping") return jsonRpc(id, { result: {} });
      if (method === "initialize") {
        return jsonRpc(id, { result: { protocolVersion: params?.protocolVersion || "2025-03-26", capabilities: { tools: {} }, serverInfo: SERVICE_INFO } });
      }
      if (method === "tools/list") {
        return jsonRpc(id, { result: { tools: Object.values(TOOLS).map((t) => t.definition) } });
      }
      if (method === "tools/call") {
        const tool = TOOLS[params?.name];
        if (!tool) return jsonRpc(id, { error: { code: -32601, message: "Unknown calc tool: " + params?.name } });
        try {
          return jsonRpc(id, { result: await tool.handler(params?.arguments || {}) });
        } catch (err) {
          return jsonRpc(id, { result: { isError: true, content: [{ type: "text", text: err.message }] } });
        }
      }
      return jsonRpc(id, { error: { code: -32601, message: "Unsupported method: " + method } });
    }
    return new Response("Not Found", { status: 404 });
  },
};
