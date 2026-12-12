// src/contract.ts
var PROJECT_RE = /^[a-z][a-z0-9]{0,30}$/;
var ENVIRONMENT_RE = /^[a-z][a-z0-9]{0,30}$/;
var FLAG_RE = /^[a-z][a-z0-9_]{0,62}$/;
var LIST_KEY_RE = /^[\x21-\x3F\x41-\x7E]{1,128}$/;
var MAX_LIST_KEYS = 500;
var REVISION_RE = /^(?:[0-9a-f]{40}|local)$/;
var RULES_PATH = "/v1/rules";
var RULES_SCHEMA_VERSION = 1;
var DEFAULT_SNAPSHOT_BRANCH = "switch-snapshot";
var REPOSITORY_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

// src/client/sha256.ts
var SHA256_K = new Uint32Array([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
function sha256HexSync(text) {
  const data = new TextEncoder().encode(text);
  const padded = new Uint8Array(data.length + 9 + 63 >> 6 << 6);
  padded.set(data);
  padded[data.length] = 128;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(data.length * 8 / 2 ** 32));
  view.setUint32(padded.length - 4, data.length * 8 >>> 0);
  const h = new Uint32Array([
    1779033703,
    3144134277,
    1013904242,
    2773480762,
    1359893119,
    2600822924,
    528734635,
    1541459225
  ]);
  const w = new Uint32Array(64);
  const rotr = (x, n) => x >>> n | x << 32 - n;
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a2 = w[i - 15];
      const b2 = w[i - 2];
      const s0 = rotr(a2, 7) ^ rotr(a2, 18) ^ a2 >>> 3;
      const s1 = rotr(b2, 17) ^ rotr(b2, 19) ^ b2 >>> 10;
      w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + (e & f ^ ~e & g) + SHA256_K[i] + w[i] >>> 0;
      const t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + (a & b ^ a & c ^ b & c) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = d + t1 >>> 0;
      d = c;
      c = b;
      b = a;
      a = t1 + t2 >>> 0;
    }
    const sum = [a, b, c, d, e, f, g, hh];
    for (let i = 0; i < 8; i++) h[i] = h[i] + sum[i] >>> 0;
  }
  return [...h].map((x) => x.toString(16).padStart(8, "0")).join("");
}

// src/rollout.ts
var encoder = new TextEncoder();
function bucketSync(flag, key) {
  return parseInt(sha256HexSync(`${flag}:${key}`).slice(0, 8), 16) % 100;
}
function isEnabledSync(flag, state, key) {
  if (!state.enabled) return false;
  if (key !== void 0) {
    if (state.deny?.includes(key)) return false;
    if (state.allow?.includes(key)) return true;
  }
  if (state.rollout === 100) return true;
  if (key === void 0) return false;
  return bucketSync(flag, key) < state.rollout;
}

// src/rules.ts
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function listProblems(name, value) {
  if (!Array.isArray(value)) return [`${name} must be an array`];
  const problems = [];
  if (value.length > MAX_LIST_KEYS) problems.push(`${name} holds more than ${MAX_LIST_KEYS} keys`);
  const seen = /* @__PURE__ */ new Set();
  for (const key of value) {
    if (typeof key !== "string" || !LIST_KEY_RE.test(key)) {
      problems.push(`${name} has a key that is not 1 to 128 printable ASCII characters without "@"`);
      break;
    }
    if (seen.has(key)) {
      problems.push(`${name} repeats a key`);
      break;
    }
    seen.add(key);
  }
  return problems;
}
function stateProblems(state) {
  if (!isRecord(state) || typeof state["enabled"] !== "boolean" || !Number.isInteger(state["rollout"]) || state["rollout"] < 0 || state["rollout"] > 100) {
    return ["not a valid state"];
  }
  const problems = [];
  for (const list of ["allow", "deny"]) {
    if (state[list] !== void 0) problems.push(...listProblems(list, state[list]));
  }
  if (problems.length === 0 && Array.isArray(state["allow"]) && Array.isArray(state["deny"])) {
    const deny = new Set(state["deny"]);
    if (state["allow"].some((k) => deny.has(k))) problems.push("a key is in both allow and deny");
  }
  return problems;
}
function parseRules(value) {
  const fail = (what) => {
    throw new Error(`invalid rules: ${what}`);
  };
  if (!isRecord(value)) return fail("not an object");
  if (value["schemaVersion"] !== RULES_SCHEMA_VERSION) return fail(`unsupported schemaVersion; expected ${RULES_SCHEMA_VERSION}`);
  if (typeof value["revision"] !== "string" || !REVISION_RE.test(value["revision"])) return fail("revision");
  if (typeof value["project"] !== "string" || !PROJECT_RE.test(value["project"])) return fail("project");
  if (typeof value["environment"] !== "string" || !ENVIRONMENT_RE.test(value["environment"])) return fail("environment");
  const flags = value["flags"];
  if (!isRecord(flags)) return fail("flags");
  for (const [name, state] of Object.entries(flags)) {
    if (!FLAG_RE.test(name)) return fail(`flag name "${name}"`);
    const problems = stateProblems(state);
    if (problems.length > 0) return fail(`state of "${name}": ${problems.join("; ")}`);
  }
  return value;
}

// src/backend/backoff.ts
var MAX_BACKOFF_MS = 5 * 6e4;
function backoffDelay(failures, pollMs, retryAfterMs) {
  const exponential = Math.min(MAX_BACKOFF_MS, pollMs * 2 ** failures);
  const jitter = 0.8 + Math.random() * 0.4;
  if (retryAfterMs !== void 0) return Math.max(pollMs, retryAfterMs) + Math.random() * 1e3;
  return Math.max(pollMs, exponential * jitter);
}

// src/backend/auth.ts
var encoder2 = new TextEncoder();
function base64url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
function derLength(length) {
  if (length < 128) return [length];
  const bytes = [];
  for (let n = length; n > 0; n = Math.floor(n / 256)) bytes.unshift(n % 256);
  return [128 | bytes.length, ...bytes];
}
function der(tag, body) {
  const head = [tag, ...derLength(body.length)];
  const out = new Uint8Array(head.length + body.length);
  out.set(head);
  out.set(body, head.length);
  return out;
}
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
function pkcs1ToPkcs8(pkcs1) {
  const version = Uint8Array.of(2, 1, 0);
  const algorithm = der(
    48,
    Uint8Array.of(6, 9, 42, 134, 72, 134, 247, 13, 1, 1, 1, 5, 0)
  );
  return der(48, concat(version, algorithm, der(4, pkcs1)));
}
function pemToPkcs8(pem) {
  const match = /-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/.exec(pem);
  if (!match) throw new Error("switch backend: the private key is not PEM");
  const label = match[1];
  let bytes;
  try {
    bytes = Uint8Array.from(atob((match[2] ?? "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  } catch {
    throw new Error("switch backend: the private key is not valid base64");
  }
  if (label === "RSA PRIVATE KEY") return pkcs1ToPkcs8(bytes);
  if (label === "PRIVATE KEY") return bytes;
  throw new Error(`switch backend: unsupported private key type "${label}"`);
}
async function importKey(pem) {
  const bytes = pemToPkcs8(pem);
  return crypto.subtle.importKey(
    "pkcs8",
    new Uint8Array(bytes),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
}
async function signJwt(key, appId, nowMs) {
  const iat = Math.floor(nowMs / 1e3) - 60;
  const header = base64url(encoder2.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const payload = base64url(encoder2.encode(JSON.stringify({ iat, exp: iat + 60 + 540, iss: String(appId) })));
  const data = `${header}.${payload}`;
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder2.encode(data)));
  return `${data}.${base64url(signature)}`;
}
var REFRESH_MARGIN_MS = 5 * 60 * 1e3;
function installationTokenIsFresh(cached, nowMs) {
  return cached !== void 0 && cached.expiresAt - REFRESH_MARGIN_MS > nowMs;
}

// src/backend/sources.ts
var SECONDARY_LIMIT_MS = 6e4;
var SourceError = class extends Error {
  constructor(message, retryAfterMs) {
    super(message);
    this.retryAfterMs = retryAfterMs;
  }
  retryAfterMs;
};
async function resolveToken(token) {
  const value = typeof token === "function" ? await token() : token;
  if (typeof value !== "string" || value === "") throw new SourceError("no token");
  return value;
}
function seconds(value) {
  if (value === null || !/^\d+$/.test(value.trim())) return void 0;
  return Number(value) * 1e3;
}
function retryDelay(response, nowMs) {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter !== null) {
    const delta = seconds(retryAfter);
    if (delta !== void 0) return delta;
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.max(0, date - nowMs);
  }
  const limited = response.status === 403 || response.status === 429;
  if (limited && response.headers.get("x-ratelimit-remaining") === "0") {
    const reset = seconds(response.headers.get("x-ratelimit-reset"));
    if (reset !== void 0) return Math.max(0, reset - nowMs);
  }
  if (limited) return SECONDARY_LIMIT_MS;
  return void 0;
}
async function interpret(response, nowMs) {
  const pollMs = seconds(response.headers.get("x-poll-interval"));
  if (response.status === 304) return { kind: "notModified", pollMs };
  if (response.status === 200) {
    return { kind: "ok", text: await response.text(), etag: response.headers.get("etag") ?? void 0, pollMs };
  }
  void response.body?.cancel().catch(() => void 0);
  return { kind: "error", reason: `HTTP ${response.status}`, retryAfterMs: retryDelay(response, nowMs) };
}
function failure(error) {
  if (error instanceof SourceError) return { kind: "error", reason: error.message, retryAfterMs: error.retryAfterMs };
  return { kind: "error", reason: error instanceof Error ? error.message : "request failed", retryAfterMs: void 0 };
}
function withoutTrailingSlash(url) {
  return url.replace(/\/+$/, "");
}
function fromServer(options) {
  const base = withoutTrailingSlash(options.url);
  return {
    kind: "server",
    async load(request) {
      try {
        const headers = {
          authorization: `Bearer ${await resolveToken(options.token)}`,
          accept: "application/json"
        };
        if (request.etag !== void 0) headers["if-none-match"] = request.etag;
        const response = await request.fetch(`${base}${RULES_PATH}`, { headers, signal: request.signal });
        return await interpret(response, Date.now());
      } catch (error) {
        return failure(error);
      }
    }
  };
}
function fromGitHub(options) {
  if (!REPOSITORY_RE.test(options.repository)) {
    throw new Error(`switch backend: repository "${options.repository}" must be owner/name`);
  }
  const anonymous = options.public === true;
  if ([options.token !== void 0, options.app !== void 0, anonymous].filter(Boolean).length !== 1) {
    throw new Error("switch backend: give exactly one of token or app");
  }
  const api = withoutTrailingSlash(options.apiUrl ?? "https://api.github.com");
  const branch = options.branch ?? DEFAULT_SNAPSHOT_BRANCH;
  const app = options.app;
  let key;
  let installationId = app?.installationId === void 0 ? void 0 : String(app.installationId);
  let cached;
  let pending;
  const github = (path, request, token, init = {}) => request.fetch(`${api}${path}`, {
    ...init,
    signal: request.signal,
    headers: {
      ...token === "" ? {} : { authorization: `Bearer ${token}` },
      "x-github-api-version": "2022-11-28",
      "user-agent": "plunz-switch-backend",
      ...init.headers ?? {}
    }
  });
  async function mintInstallationToken(request) {
    if (app === void 0) throw new SourceError("no app");
    key ??= importKey(app.privateKey);
    let jwt;
    try {
      jwt = await signJwt(await key, app.appId, Date.now());
    } catch (error) {
      key = void 0;
      throw new SourceError(error instanceof Error ? error.message : "cannot sign the App JWT");
    }
    if (installationId === void 0) {
      const found = await github(`/repos/${options.repository}/installation`, request, jwt);
      if (found.status !== 200) {
        throw new SourceError(`installation lookup: HTTP ${found.status}`, retryDelay(found, Date.now()));
      }
      const body2 = await found.json();
      if (typeof body2.id !== "number" && typeof body2.id !== "string") throw new SourceError("installation lookup: no id");
      installationId = String(body2.id);
    }
    const name = options.repository.split("/")[1] ?? "";
    const created = await github(`/app/installations/${installationId}/access_tokens`, request, jwt, {
      method: "POST",
      headers: { accept: "application/vnd.github+json", "content-type": "application/json" },
      body: JSON.stringify({ repositories: [name], permissions: { contents: "read" } })
    });
    if (created.status !== 201 && created.status !== 200) {
      throw new SourceError(`installation token: HTTP ${created.status}`, retryDelay(created, Date.now()));
    }
    const body = await created.json();
    const expiresAt = typeof body.expires_at === "string" ? Date.parse(body.expires_at) : Number.NaN;
    if (typeof body.token !== "string" || body.token === "") throw new SourceError("installation token: no token");
    cached = { token: body.token, expiresAt: Number.isNaN(expiresAt) ? Date.now() + 36e5 : expiresAt };
    return cached.token;
  }
  async function accessToken(request) {
    if (anonymous) return "";
    if (options.token !== void 0) return resolveToken(options.token);
    if (installationTokenIsFresh(cached, Date.now())) return cached.token;
    pending ??= mintInstallationToken(request).finally(() => {
      pending = void 0;
    });
    return pending;
  }
  return {
    kind: "github",
    async load(request) {
      const file = options.path === void 0 ? `${request.project}/${request.environment}.json` : options.path.split("/").map(encodeURIComponent).join("/");
      const path = `/repos/${options.repository}/contents/${file}?ref=${encodeURIComponent(branch)}`;
      try {
        for (let attempt = 0; ; attempt += 1) {
          const token = await accessToken(request);
          const headers = { accept: "application/vnd.github.raw+json" };
          if (request.etag !== void 0) headers["if-none-match"] = request.etag;
          const response = await github(path, request, token, { headers });
          if (response.status === 401 && app !== void 0 && attempt === 0) {
            cached = void 0;
            void response.body?.cancel().catch(() => void 0);
            continue;
          }
          return await interpret(response, Date.now());
        }
      } catch (error) {
        return failure(error);
      }
    }
  };
}

// src/backend/index.ts
var DEFAULT_POLL_MS = 6e4;
var MIN_POLL_MS = 15e3;
function accepted(value, project, environment) {
  try {
    const rules = parseRules(value);
    return rules.project === project && rules.environment === environment ? rules : void 0;
  } catch {
    return void 0;
  }
}
function createSwitchBackend(options) {
  const { project, environment, defaults, source } = options;
  if (!PROJECT_RE.test(project)) throw new Error(`switch backend: invalid project "${project}"`);
  if (!ENVIRONMENT_RE.test(environment) || environment === "description") {
    throw new Error(`switch backend: invalid environment "${environment}"`);
  }
  const requested = options.pollMs ?? DEFAULT_POLL_MS;
  if (!Number.isFinite(requested)) throw new Error("switch backend: pollMs must be a number");
  const pollMs = Math.max(MIN_POLL_MS, requested);
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));
  let rules = options.initial === void 0 ? void 0 : accepted(options.initial, project, environment);
  let etag;
  let failures = 0;
  let closed = false;
  let timer;
  let inflight;
  let controller;
  const listeners = /* @__PURE__ */ new Set();
  const notify = () => {
    for (const fn of [...listeners]) {
      try {
        fn();
      } catch {
      }
    }
  };
  const schedule = (delayMs) => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(() => void refresh(), delayMs);
    timer.unref?.();
  };
  const backoff = (retryAfterMs) => {
    failures += 1;
    return backoffDelay(failures, pollMs, retryAfterMs);
  };
  const load = async () => {
    controller = new AbortController();
    const result = await source.load({ project, environment, etag, signal: controller.signal, fetch: doFetch });
    if (closed) return;
    if (result.kind === "notModified") {
      failures = 0;
      schedule(Math.max(pollMs, result.pollMs ?? 0));
      return;
    }
    if (result.kind === "ok") {
      let parsed;
      try {
        parsed = accepted(JSON.parse(result.text), project, environment);
      } catch {
        parsed = void 0;
      }
      if (parsed) {
        failures = 0;
        etag = result.etag;
        const changed = rules === void 0 || JSON.stringify(rules) !== JSON.stringify(parsed);
        rules = parsed;
        schedule(Math.max(pollMs, result.pollMs ?? 0));
        if (changed) notify();
        return;
      }
      etag = void 0;
      schedule(backoff(void 0));
      return;
    }
    schedule(backoff(result.retryAfterMs));
  };
  function refresh() {
    if (closed) return Promise.resolve();
    clearTimeout(timer);
    inflight ??= load().catch(() => {
      if (!closed) schedule(backoff(void 0));
    }).finally(() => {
      inflight = void 0;
    });
    return inflight;
  }
  const ready = refresh();
  return {
    ready,
    isEnabled(flag, key) {
      const state = rules?.flags[flag];
      if (state === void 0) return defaults[flag] ?? false;
      return isEnabledSync(flag, state, key);
    },
    revision: () => rules?.revision,
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    refresh,
    close() {
      closed = true;
      clearTimeout(timer);
      controller?.abort();
      listeners.clear();
    }
  };
}
export {
  DEFAULT_POLL_MS,
  MAX_BACKOFF_MS,
  MIN_POLL_MS,
  createSwitchBackend,
  fromGitHub,
  fromServer
};
