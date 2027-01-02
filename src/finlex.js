// Finlexin avoimen datan rajapinnan asiakas.
// Dokumentaatio: https://www.finlex.fi/fi/avoin-data ja
// OpenAPI-kuvaus https://opendata.finlex.fi/Finlex_avoin_data_v0_4_0.yaml

export const API_BASE = "https://opendata.finlex.fi/finlex/avoindata/v1";
const USER_AGENT = "finlex-mcp/1.0 (Claude-liitin; Cloudflare Worker)";

const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_ATTEMPTS = 3;

export class FinlexError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function cacheApi() {
  // Cloudflare Workersissa on caches.default; Node-testeissä ei.
  try {
    return typeof caches !== "undefined" && caches.default ? caches.default : null;
  } catch {
    return null;
  }
}

/**
 * Hakee URL:n tekstinä. Välimuisti Cloudflaren Cache API:lla (ttl sekunteina).
 * 404 palauttaa null.
 */
export async function fetchText(url, { ttl = 3600, accept = "application/xml", fresh = false } = {}) {
  const cache = fresh ? null : cacheApi();
  const cacheKey = new Request(url + (url.includes("?") ? "&" : "?") + "_accept=" + encodeURIComponent(accept));
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      if (hit.status === 404) return null;
      return await hit.text();
    }
  }

  let lastErr;
  const attempts = fresh ? 1 : MAX_ATTEMPTS;
  for (let attempt = 0; attempt < attempts; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: accept, "Accept-Encoding": "gzip" },
        ...(fresh ? { redirect: "manual", cache: "no-store" } : {}),
      });
    } catch (e) {
      lastErr = e;
      if (!fresh || attempt + 1 < attempts) await sleep(500 * 2 ** attempt);
      continue;
    }
    // Workers tukee manual-tilaa; todistehaun 3xx-vastausta ei seurata.
    if (fresh && res.status >= 300 && res.status < 400)
      throw new FinlexError("Todistehaun uudelleenohjausta ei seurata", res.status);
    if (res.status === 404) {
      if (cache) {
        await cache.put(cacheKey, new Response("", { status: 404, headers: { "Cache-Control": "max-age=600" } }));
      }
      return null;
    }
    if (res.ok) {
      if (fresh && (res.status !== 200 || res.headers.has("Content-Range")))
        throw new FinlexError("Todistehaun vastaus ei ole kokonainen HTTP 200", res.status);
      if (fresh && (res.redirected || (res.url && new URL(res.url).href !== new URL(url).href)))
        throw new FinlexError("Todistehaun osoite vaihtui", 0);
      const body = await res.text();
      if (cache && ttl > 0) {
        await cache.put(
          cacheKey,
          new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": `max-age=${ttl}` } }),
        );
      }
      return body;
    }
    lastErr = new FinlexError(`Finlex vastasi ${res.status}`, res.status);
    if (!RETRY_STATUS.has(res.status) || fresh) break;
    await sleep(500 * 2 ** attempt);
  }
  throw lastErr instanceof FinlexError ? lastErr : new FinlexError(`Finlexiin ei saatu yhteyttä: ${lastErr?.message ?? lastErr}`, 0);
}

/** Lukee välimuistiin tallennetun johdetun tiedon (JSON). Palauttaa undefined, jos ei löydy. */
export async function cacheGetJson(key) {
  const cache = cacheApi();
  if (!cache) return undefined;
  const hit = await cache.match(new Request(key));
  if (!hit) return undefined;
  try {
    return await hit.json();
  } catch {
    return undefined;
  }
}

/** Tallentaa johdetun tiedon (JSON) välimuistiin ttl sekunniksi. */
export async function cachePutJson(key, value, ttl) {
  const cache = cacheApi();
  if (!cache || !(ttl > 0)) return;
  await cache.put(
    new Request(key),
    new Response(JSON.stringify(value), { headers: { "Content-Type": "application/json", "Cache-Control": `max-age=${ttl}` } }),
  );
}

/** Hakee binääritiedoston (esim. PDF). 404 palauttaa null. */
export async function fetchBytes(url, { ttl = 86400 } = {}) {
  const cache = cacheApi();
  const cacheKey = new Request(url + (url.includes("?") ? "&" : "?") + "_bytes=1");
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit.status === 404 ? null : new Uint8Array(await hit.arrayBuffer());
  }
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/pdf" } });
    if (res.status === 404) return null;
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      if (cache && ttl > 0) {
        await cache.put(cacheKey, new Response(buf, { headers: { "Cache-Control": `max-age=${ttl}` } }));
      }
      return buf;
    }
    if (!RETRY_STATUS.has(res.status) || attempt === MAX_ATTEMPTS - 1) {
      throw new FinlexError(`Finlex vastasi ${res.status}`, res.status);
    }
    await sleep(500 * 2 ** attempt);
  }
  return null;
}

/**
 * Lukee vastauksen alusta vain sen verran, että otsikko ja voimassaolo löytyvät,
 * ja katkaisee latauksen. Säästää kaistaa hakutulosten otsikoissa.
 */
export async function fetchHead(url) {
  const cache = cacheApi();
  const cacheKey = new Request(url + "?_head=1");
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit.status === 404 ? null : JSON.parse(await hit.text());
  }
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/xml" } });
    if (res.status === 404) return null;
    if (!res.ok) {
      if (RETRY_STATUS.has(res.status) && attempt < MAX_ATTEMPTS - 1) {
        await sleep(500 * 2 ** attempt);
        continue;
      }
      throw new FinlexError(`Finlex vastasi ${res.status}`, res.status);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    while (buf.length < 400_000) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      if (buf.includes("</docTitle>")) break;
    }
    try {
      await reader.cancel();
    } catch {}
    const info = {
      title: decodeXmlText(match(buf, /<docTitle[^>]*>([\s\S]*?)<\/docTitle>/)),
      inForce: match(buf, /<finlex:isInForce value="(true|false)"/),
      version: match(buf, /<FRBRversionNumber value="([^"]*)"/),
    };
    if (cache) {
      await cache.put(cacheKey, new Response(JSON.stringify(info), { headers: { "Cache-Control": "max-age=21600" } }));
    }
    return info;
  }
  return null;
}

function match(s, re) {
  const m = s.match(re);
  return m ? m[1] : null;
}

function decodeXmlText(s) {
  if (!s) return null;
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// --- Polut ---

export function langVersion(lang, version) {
  return `${lang}@${version ?? ""}`;
}

export function consolidatedUrl(year, number, lang = "fin", version = "latest") {
  return `${API_BASE}/akn/fi/act/statute-consolidated/${year}/${encodeURIComponent(number)}/${langVersion(lang, version)}`;
}

export function originalUrl(year, number, lang = "fin") {
  return `${API_BASE}/akn/fi/act/statute/${year}/${encodeURIComponent(number)}/${langVersion(lang, "")}`;
}

/** Hallituksen esitys (Akoma Ntoso -doc). */
export function proposalUrl(year, number, lang = "fin") {
  return `${API_BASE}/akn/fi/doc/government-proposal/${year}/${encodeURIComponent(number)}/${lang}@`;
}

/** Finlexin verkkosivu esitykselle (vain suomenkielinen osoite tiedossa). */
export function proposalWebUrl(year, number) {
  return `https://www.finlex.fi/fi/hallituksen-esitykset/${year}/${number}`;
}

/**
 * Listaustietueen akn_uri lastSeen-muotoon: "/akn/fi/act/statute-consolidated/1992/912/fin@20000693".
 * Kieli ja versio (fin@...) pidetään mukana: silloin Finlex jättää viimeisen tietueen pois, ilman sitä se
 * palauttaisi sen uudelleen (tarkistettu 22.11.2026).
 */
export function lastSeenOf(uri) {
  return String(uri ?? "").replace(/^https?:\/\/[^/]+\/finlex\/avoindata\/v1/, "");
}

/**
 * Listauksen sivut 1..maxPages. Finlex vaihtaa sivutuksen page-parametrista avainpohjaiseen
 * lastSeen-parametriin (ilmoitus finlex.fi/fi/avoin-data: "viikolla 47"; arvo on edellisen sivun
 * viimeisen tietueen akn-URI). Jotta haku toimii kummassakin mallissa, sivut haetaan
 * järjestyksessä ja jokaisessa pyynnössä annetaan sekä page että edellisen sivun lastSeen.
 * Palauttaa sivut taulukkona; lopettaa, kun sivu on vajaa tai ei tuo uusia tietueita.
 */
export async function walkList(url, maxPages, { ttl = 3600 } = {}) {
  const pages = [];
  const seen = new Set();
  let lastSeen = null;
  // Finlex kehottaa lopettamaan page-parametrin käytön. Jos rajapinta hylkää sen (400 tai 422), sama sivu
  // haetaan ilman sitä, ja loput sivut pelkällä lastSeen-arvolla (tarkistettu 16.11.2026: muutos ei vielä voimassa).
  let usePage = true;
  const pageUrl = (k) => {
    const q = [usePage ? `page=${k}` : "", lastSeen ? `lastSeen=${encodeURIComponent(lastSeen)}` : ""].filter(Boolean).join("&");
    return q ? `${url}${url.includes("?") ? "&" : "?"}${q}` : url;
  };
  for (let k = 1; k <= maxPages; k++) {
    let txt;
    try {
      txt = await fetchText(pageUrl(k), { ttl, accept: "application/json" });
    } catch (e) {
      if (!usePage || !(e instanceof FinlexError) || (e.status !== 400 && e.status !== 422)) throw e;
      usePage = false;
      txt = await fetchText(pageUrl(k), { ttl, accept: "application/json" });
    }
    const arr = txt ? JSON.parse(txt) : [];
    // Rajapinta ei tunnistanut sivutusta (palautti saman sivun uudelleen): tuloksia ei enempää.
    if (!arr.some((x) => !seen.has(x.akn_uri))) break;
    for (const x of arr) seen.add(x.akn_uri);
    pages.push(arr);
    if (arr.length < 10) break;
    lastSeen = lastSeenOf(arr[arr.length - 1].akn_uri);
  }
  return pages;
}

/** Listauksen sivu (1-pohjainen); edelliset sivut haetaan välimuistista tai rajapinnasta. Tyhjä, kun tuloksia ei ole. */
export async function fetchListPage(url, page, opts = {}) {
  const pages = await walkList(url, page, opts);
  return pages.length === page ? pages[page - 1] : [];
}

export function docListUrl(docType, params) {
  return listUrl(docType, params).replace("/akn/fi/act/", "/akn/fi/doc/");
}

export function listUrl(docType, params) {
  const q = new URLSearchParams({ format: "json" });
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => q.append(k, x));
    else q.set(k, String(v));
  }
  return `${API_BASE}/akn/fi/act/${docType}/list?${q.toString()}`;
}

/** Finlexin verkkosivun osoite ihmislukijalle. */
export function webUrl(year, number, lang = "fin", original = false) {
  const l = lang === "swe" ? "sv" : "fi";
  const base = l === "sv" ? "lagstiftning" : "lainsaadanto";
  if (original) {
    const coll = l === "sv" ? "forfattningssamling" : "saadoskokoelma";
    return `https://www.finlex.fi/${l}/${base}/${coll}/${year}/${number}`;
  }
  return `https://www.finlex.fi/${l}/${base}/${year}/${number}`;
}

// --- Lakivahdin rajattu, tuore listausnäyte (HOLD) ---
const listEvidenceError = msg => new FinlexError("Finlexin listatodiste puutteellinen: " + msg, 0);
const own = (o,k) => Object.hasOwn(o,k);
function statuteURI(raw, year) {
  if (typeof raw !== "string" || raw.length > 300) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || !["opendata.finlex.fi","avoindata.finlex.fi"].includes(u.hostname) ||
        u.username || u.password || u.port || u.search || u.hash || raw !== u.origin + u.pathname) return null;
    const m = u.pathname.match(/^\/finlex\/avoindata\/v1(\/akn\/fi\/act\/statute\/(\d{4})\/([1-9]\d*)\/fin@)$/);
    if (!m || m[2] !== String(year) || !Number.isSafeInteger(Number(m[3]))) return null;
    return { lastSeen:m[1], number:Number(m[3]) };
  } catch { return null; }
}
function offsetDateTime(raw) {
  if (typeof raw !== "string") return null;
  const m = raw.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/);
  if (!m || !Number.isFinite(Date.parse(m[1])) || new Date(m[1]).toISOString().slice(0,10) !== m[1] ||
      +m[2] > 23 || +m[3] > 59 || +m[4] > 59) return null;
  if (m[6] !== "Z") {
    const h = +m[6].slice(1,3), min = +m[6].slice(4,6);
    if (h > 14 || min > 59 || (h === 14 && min !== 0)) return null;
  }
  const time = Date.parse(raw);
  return Number.isFinite(time) ? {time,utc:new Date(time).toISOString()} : null;
}
function strictCursor(cursor, year, sortBy, limit) {
  if (cursor === null) return null;
  if (!cursor || typeof cursor !== "object" || Array.isArray(cursor) ||
      !["year","sortBy","limit","lastSeen","modified"].every(k => own(cursor,k)) ||
      Object.keys(cursor).length !== 5 || cursor.year !== year || cursor.sortBy !== sortBy || cursor.limit !== limit ||
      typeof cursor.lastSeen !== "string") throw listEvidenceError("väärä sivutuksen lähdesidos");
  const parsed = statuteURI(API_BASE + cursor.lastSeen, year), modified = offsetDateTime(cursor.modified);
  if (!parsed || parsed.lastSeen !== cursor.lastSeen || !modified) throw listEvidenceError("virheellinen yhdistelmäkursori");
  return { ...parsed, modified:cursor.modified, time:modified.time };
}
/**
 * One page only, no automatic crawler. Observed narrow publication scope:
 * original statute, one year, Finnish original expression, number ascending
 * or modified descending with observed descending numeric tie-breaker.
 * Finlex docs require lastSeen + lastSeenModified for modified sorting.
 * This is a page observation, NEVER an atomic/full change-history snapshot.
 * Oikaisut and consolidated versions need independent source evidence.
 */
export async function observeStatuteListPage({year, sortBy="number", limit=3, cursor=null}={}) {
  if (!Number.isSafeInteger(year) || year < 1800 || year > 9999 ||
      !["number","modified"].includes(sortBy) || !Number.isSafeInteger(limit) || limit < 1 || limit > 10)
    throw listEvidenceError("vain rajattu alkuperäisten säädösten vuosi ja järjestys");
  const prior = strictCursor(cursor,year,sortBy,limit);
  const url = listUrl("statute",{startYear:year,endYear:year,langAndVersion:"fin@",limit,sortBy,
    lastSeen:prior?.lastSeen,lastSeenModified:sortBy==="modified"?prior?.modified:undefined});
  const body = await fetchText(url,{ttl:0,accept:"application/json",fresh:true});
  if (body === null) throw listEvidenceError("404 ei ole tyhjä lista");
  let list;
  try { list = JSON.parse(body); } catch { throw listEvidenceError("virheellinen JSON"); }
  if (!Array.isArray(list) || list.length > limit) throw listEvidenceError("virheellinen listamuoto tai sivukoko");
  let prev = prior;
  const ids = new Set(), rows = [];
  for (const r of list) {
    if (!r || typeof r !== "object" || Array.isArray(r) ||
        !["akn_uri","modified","status"].every(k=>own(r,k)) ||
        (r.status !== null && (typeof r.status !== "string" || !r.status.trim() || r.status.length > 80)))
      throw listEvidenceError("tunniste, modified tai status puuttuu");
    const id = statuteURI(r.akn_uri,year), time = offsetDateTime(r.modified);
    if (!id || !time || ids.has(id.lastSeen)) throw listEvidenceError("väärä, puuttuva tai toistuva tietue");
    if (prev && (id.lastSeen === prev.lastSeen || (sortBy==="number" ? id.number <= prev.number :
        time.time > prev.time || (time.time === prev.time && id.number >= prev.number))))
      throw listEvidenceError("sivu ei jatka todennettua järjestystä");
    ids.add(id.lastSeen);
    rows.push({akn_uri:r.akn_uri,lastSeen:id.lastSeen,number:id.number,modified:r.modified,modifiedUtc:time.utc,status:r.status});
    prev={...id,modified:r.modified,time:time.time};
  }
  const full = rows.length === limit;
  const nextCursor = full ? {year,sortBy,limit,lastSeen:prev.lastSeen,modified:prev.modified} : null;
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(body))),
    b=>b.toString(16).padStart(2,"0")).join("");
  return {rows,nextCursor,evidence:{scope:"statute-original-fin",year,sortBy,limit,
    requestedCursor:prior?{year,sortBy,limit,lastSeen:prior.lastSeen,modified:prior.modified}:null,
    observedAt:new Date().toISOString(),responseTextSha256:digest,returned:rows.length,
    endOfPageSequenceObserved:!full,coverage:"unverified"}};
}
