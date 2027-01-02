// Akoma Ntoso -säädösdokumentin tulkinta ja muotoilu tekstiksi.

import { parseXml, find, findAll, child, childrenNamed, elements, textOf } from "./xml.js";
import { FinlexError, originalUrl } from "./finlex.js";

const STRUCT = new Set(["part", "chapter", "title", "subchapter", "division", "subdivision", "book", "subtitle"]);
const ITEMS = new Set(["paragraph", "subparagraph", "point", "item", "indent", "list", "alinea", "clause", "subclause"]);
const TEXTUAL = new Set(["intro", "content", "wrapUp", "wrap"]);

export function parseStatute(xml) {
  const root = parseXml(xml);
  const act = find(root, "act");
  if (!act) return null;
  return { root, act };
}

// ---------- Metatiedot ----------

export function metadata(doc) {
  const { act } = doc;
  const meta = child(act, "meta");
  const work = meta ? find(meta, "FRBRWork") : null;
  const expr = meta ? find(meta, "FRBRExpression") : null;
  const prop = meta ? child(meta, "proprietary") : null;
  const preface = child(act, "preface");

  const frbrDate = (node, name) => {
    if (!node) return null;
    const d = childrenNamed(node, "FRBRdate").find((x) => x.attrs.name === name);
    return d ? d.attrs.date : null;
  };
  const alias = (node) => {
    const a = node ? childrenNamed(node, "FRBRalias").find((x) => x.attrs.name === "eli") : null;
    return a ? a.attrs.value : null;
  };

  const out = {
    contains: act.attrs.contains ?? null,
    title: preface ? textOf(find(preface, "docTitle")) : null,
    docNumber: preface ? textOf(find(preface, "docNumber")) : null,
    subtype: work ? child(work, "FRBRsubtype")?.attrs.value ?? null : null,
    dateIssued: frbrDate(work, "dateIssued"),
    eliWork: alias(work),
    eliExpression: alias(expr),
    versionNumber: expr ? child(expr, "FRBRversionNumber")?.attrs.value ?? null : null,
    dateConsolidated: frbrDate(expr, "dateConsolidated"),
    language: expr ? child(expr, "FRBRlanguage")?.attrs.language ?? null : null,
    keywords: meta ? findAll(meta, "keyword").map((k) => k.attrs.showAs).filter(Boolean) : [],
    isInForce: null,
    dateEntryIntoForce: null,
    relations: {},
    preliminaryWork: null,
  };

  if (prop) {
    const inForceFlag = child(prop, "finlex:isInForce");
    if (inForceFlag) out.isInForce = inForceFlag.attrs.value === "true";
    const inForce = child(prop, "finlex:inForce");
    if (inForce) out.dateEntryIntoForce = find(inForce, "finlex:dateEntryIntoForce")?.attrs.date ?? null;
    for (const el of elements(prop)) {
      const refs = childrenNamed(el, "finlex:statuteReference");
      if (!refs.length) continue;
      const key = el.name.replace(/^finlex:/, "");
      out.relations[key] = refs.map((r) => {
        const ref = find(r, "finlex:ref");
        const date = find(r, "finlex:dateEntryIntoForce");
        const note = find(r, "finlex:noteEditorial");
        return {
          id: ref ? textOf(ref) : null,
          href: ref ? ref.attrs.href : null,
          entryIntoForce: date ? date.attrs.date ?? null : null,
          note: note ? textOf(note) : null,
        };
      });
    }
  }

  const prelim = findAll(act, "hcontainer").find((h) => h.attrs.name === "preliminaryWork");
  if (prelim) out.preliminaryWork = textOf(prelim);
  return out;
}

// ---------- Rakenne ----------

export function provisionsRoot(act) {
  const body = child(act, "body");
  if (!body) return null;
  const wrapper = findAll(body, "hcontainer").find((h) => h.attrs.name === "statuteProvisionsWrapper");
  return wrapper ?? body;
}

export function normNum(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/§|luku|kap\.?|kapitel|osa|avd\.?|mom\.?/g, "")
    .replace(/\s+/g, "")
    .replace(/\.$/, "")
    .trim();
}

export function numOf(node) {
  const n = child(node, "num");
  return n ? textOf(n) : "";
}

export function headingOf(node) {
  const h = child(node, "heading");
  return h ? textOf(h) : "";
}

/** Sisällysluettelo: osat, luvut ja pykälät otsikoineen. */
export function tableOfContents(doc, maxChars = 30000) {
  const rootEl = provisionsRoot(doc.act);
  if (!rootEl) return "(Säädöksessä ei ole jäsenneltyä tekstiosaa.)";
  const lines = [];
  const walk = (node, depth) => {
    let pending = []; // otsikottomat pykälät tiiviisti
    const seen = new Map();
    const flush = () => {
      if (pending.length) {
        lines.push("  ".repeat(depth) + pending.join(", "));
        pending = [];
      }
    };
    for (const el of elements(node)) {
      if (STRUCT.has(el.name)) {
        flush();
        const label = [numOf(el), headingOf(el)].filter(Boolean).join(" ");
        lines.push("  ".repeat(depth) + (label || el.name));
        walk(el, depth + 1);
      } else if (el.name === "section") {
        const num = numOf(el);
        const key = normNum(num);
        if (seen.has(key)) {
          seen.get(key).multi = true;
          continue;
        }
        const entry = { num, heading: headingOf(el), multi: false };
        seen.set(key, entry);
        if (entry.heading) {
          flush();
          lines.push("  ".repeat(depth) + `${num} ${entry.heading}`);
          entry.line = lines.length - 1;
        } else {
          pending.push(num);
        }
      } else if (el.name === "hcontainer" && el.attrs.name !== "noteAuthorial") {
        flush();
        walk(el, depth);
      }
    }
    flush();
    for (const e of seen.values()) {
      if (e.multi && e.line !== undefined) lines[e.line] += " (useampi sanamuoto, ks. pykälä)";
    }
  };
  walk(rootEl, 0);
  let out = lines.join("\n");
  if (out.length > maxChars) out = out.slice(0, maxChars) + "\n… (sisällysluettelo katkaistu)";
  return out;
}

// ---------- Tekstin muotoilu ----------

// Aikaan sidotut merkinnät jätetään muotoiluun merkeiksi, jotta muotoiltu teksti
// voidaan tallentaa välimuistiin. finalize() korvaa merkit pyynnön hetkellä.
// Ohjausmerkit (U+0001, U+0002) eivät ole sallittuja XML 1.0 -tekstissä, joten
// ne eivät voi esiintyä säädöstekstissä.
const MARK_FUT = "\u0001";
const MARK_WARN = "\u0002";

function versionLabel(el) {
  const l = el.attrs["finlex:originalVersionLabel"];
  if (!l) return "";
  let extra = "";
  const lm = l.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\/(\d+)/);
  if (lm) extra = `${MARK_FUT}${lm[4]}/${lm[3]}${MARK_FUT}`;
  return ` [sanamuoto: ${l}${extra}]`;
}

const FUT_RE = /\u0001([^\u0001]*)\u0001/g;
const WARN_RE = /\n( *)\u0002(\d+)\|(\d+)\|(\d+)\u0002/g;

/**
 * Korvaa muotoillun tekstin aikamerkit.
 * future: Map muutossäädös ("597/2026") -> voimaantulopäivä tekstinä.
 */
export function finalize(text, future = new Map(), today = new Date()) {
  if (text.indexOf(MARK_FUT) !== -1) {
    text = text.replace(FUT_RE, (_, id) => {
      const d = future.get(id);
      return d ? `, EI VIELÄ VOIMASSA, voimaan ${d}` : "";
    });
  }
  if (text.indexOf(MARK_WARN) !== -1) {
    text = text.replace(WARN_RE, (_, pad, d, m, y) => {
      const w = futureWarning(`tulee voimaan ${d}.${m}.${y}`, today);
      return w ? `\n${pad}${w}` : "";
    });
  }
  return text;
}

function paragraphsText(node) {
  const ps = elements(node).filter((c) => c.name === "p" || c.name === "block" || c.name === "table");
  if (!ps.length) return [textOf(node)].filter(Boolean);
  return ps.map((p) => (p.name === "table" ? tableText(p) : textOf(p))).filter(Boolean);
}

export function tableText(table) {
  return findAll(table, "tr")
    .map((tr) =>
      elements(tr)
        .filter((c) => c.name === "td" || c.name === "th")
        .map((c) => textOf(c))
        .join(" | "),
    )
    .join("\n");
}

/** Muotoilee yhden elementin tekstiriveiksi. */
export function render(node, depth = 0, ctx = { mom: 0 }) {
  const pad = "  ".repeat(depth);
  const lines = [];
  const name = node.name;

  if (STRUCT.has(name)) {
    const label = [numOf(node), headingOf(node)].filter(Boolean).join(" ");
    if (label) lines.push(`${pad}${label}`);
    for (const el of elements(node)) {
      if (el.name === "num" || el.name === "heading") continue;
      lines.push(...render(el, depth, ctx));
    }
    return lines;
  }

  if (name === "section") {
    const label = [numOf(node), headingOf(node)].filter(Boolean).join(" ");
    lines.push(`${pad}${label}${versionLabel(node)}`);
    let mom = 0;
    for (const el of elements(node)) {
      if (el.name === "num" || el.name === "heading") continue;
      if (el.name === "subsection") {
        mom++;
        lines.push(...renderSubsection(el, mom, depth + 1));
      } else {
        lines.push(...render(el, depth + 1, ctx));
      }
    }
    return lines;
  }

  if (name === "subsection") {
    ctx.mom = (ctx.mom ?? 0) + 1;
    return renderSubsection(node, ctx.mom, depth);
  }

  if (ITEMS.has(name)) {
    const num = numOf(node);
    const head = headingOf(node);
    const sub = [];
    let first = true;
    for (const el of elements(node)) {
      if (el.name === "num" || el.name === "heading") continue;
      if (TEXTUAL.has(el.name)) {
        const texts = paragraphsText(el);
        texts.forEach((t) => {
          if (first) {
            sub.push(`${pad}${[num, head, t].filter(Boolean).join(" ")}${versionLabel(node)}`);
            first = false;
          } else sub.push(`${pad}  ${t}`);
        });
      } else {
        if (first) {
          sub.push(`${pad}${[num, head].filter(Boolean).join(" ")}${versionLabel(node)}`);
          first = false;
        }
        sub.push(...render(el, depth + 1, ctx));
      }
    }
    if (first) sub.push(`${pad}${[num, head].filter(Boolean).join(" ")}${versionLabel(node)}`);
    return sub;
  }

  if (TEXTUAL.has(name)) {
    return paragraphsText(node).map((t) => pad + t);
  }

  if (name === "hcontainer") {
    if (node.attrs.name === "noteAuthorial") {
      const t = textOf(node);
      const m = futureDate(t);
      return [`${pad}Huomautus (Finlex): ${t}`, ...(m ? [`${pad}${MARK_WARN}${m[1]}|${m[2]}|${m[3]}${MARK_WARN}`] : [])];
    }
    const label = [numOf(node), headingOf(node)].filter(Boolean).join(" ");
    if (label) lines.push(pad + label);
    for (const el of elements(node)) {
      if (el.name === "num" || el.name === "heading") continue;
      lines.push(...render(el, depth, ctx));
    }
    return lines;
  }

  if (name === "crossHeading") return [`${pad}Väliotsikko: ${textOf(node)}`];
  if (name === "num" || name === "heading") return [];
  if (name === "table") return [pad + tableText(node)];
  if (name === "p" || name === "block") {
    const t = textOf(node);
    return t ? [pad + t] : [];
  }

  // Tuntematon elementti: lapset läpi, tai teksti jos lapsia ei ole.
  const els = elements(node);
  if (!els.length) {
    const t = textOf(node);
    return t ? [pad + t] : [];
  }
  for (const el of els) lines.push(...render(el, depth, ctx));
  return lines;
}

function renderSubsection(node, mom, depth) {
  const pad = "  ".repeat(depth);
  const out = [];
  const prefix = `(${mom} mom.)`;
  let first = true;
  for (const el of elements(node)) {
    if (el.name === "num") continue;
    if (TEXTUAL.has(el.name)) {
      for (const t of paragraphsText(el)) {
        if (first) {
          out.push(`${pad}${prefix}${versionLabel(node)} ${t}`);
          first = false;
        } else out.push(`${pad}${t}`);
      }
    } else {
      if (first) {
        out.push(`${pad}${prefix}${versionLabel(node)}`);
        first = false;
      }
      out.push(...render(el, depth + 1));
    }
  }
  if (first) out.push(`${pad}${prefix}${versionLabel(node)}`);
  return out;
}

/** Huomautuksen tuleva voimaantulopäivä (vastaavuus d, m, v) tai null. */
function futureDate(text) {
  return text.match(/tulee voimaan (\d{1,2})\.(\d{1,2})\.(\d{4})/) || text.match(/träder i kraft (?:den )?(\d{1,2})\.(\d{1,2})\.(\d{4})/);
}

/** Jos huomautus kertoo tulevasta voimaantulosta, palauttaa varoituksen. */
export function futureWarning(text, today = new Date()) {
  const m = futureDate(text);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  if (d > today) {
    return `HUOM: muutos tulee voimaan vasta ${m[1]}.${m[2]}.${m[3]}. Tarkista, kumpi sanamuoto on voimassa tarkasteltavana ajankohtana.`;
  }
  return null;
}

// ---------- Pykäläryhmän muotoilu ----------

/** pre: valinnainen { node, lines } jo muotoillulle solmulle (ei muotoilla kahdesti). */
export function renderGroup(group, pre) {
  const lines = [];
  if (group.chapter) {
    lines.push([numOf(group.chapter), headingOf(group.chapter)].filter(Boolean).join(" "));
  }
  let secCount = 0;
  for (const n of group.nodes) {
    if (n.name === "section") {
      secCount++;
      if (secCount > 1) lines.push("", "Toinen sanamuoto samasta pykälästä (katso huomautus yllä, joka kertoo kumpi on aiempi):");
      lines.push(...(pre && pre.node === n ? pre.lines : render(n, 0)));
    } else {
      lines.push("", ...render(n, 0));
    }
  }
  return lines.join("\n");
}

// --- Lakivahdin rajattu alkuperäisen säädösdokumentin lähdetodiste (HOLD) ---
const AXN = "http://docs.oasis-open.org/legaldocml/ns/akn/3.0";
const FINLEX_NS = "http://data.finlex.fi/schema/finlex";
const MAX_EVIDENCE_XML = 2_000_000;
const evidenceError = msg => new FinlexError("Finlexin säädöstodiste puutteellinen: " + msg, 0);
const xmlDay = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;

// parseXml intentionally tolerates malformed legacy input. Before using it
// as evidence, reject unbalanced/truncated tags and duplicate attributes,
// keeping this narrow, dependency-free gate separate from its legacy parser.
function evidenceXmlEnvelope(xml) {
  const stack = [];
  let roots = 0, pos = 0;
  const tag = /<\/?([A-Za-z_][\w.:-]*)(?=[\s/>])(?:[^<>"']|"[^"<]*"|'[^'<]*')*>/y;
  const attr = /\s+([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y;
  while (pos < xml.length) {
    const i = xml.indexOf("<",pos);
    const stop = i < 0 ? xml.length : i;
    if (!stack.length && xml.slice(pos,stop).trim()) throw evidenceError("teksti XML-juuren ulkopuolella");
    if (i < 0) break;
    if (xml.startsWith("<!--",i) || xml.startsWith("<![CDATA[",i)) {
      const comment = xml.startsWith("<!--",i), endToken=comment?"-->":"]]>";
      const end=xml.indexOf(endToken,i+(comment?4:9));
      if (end < 0 || (!comment && !stack.length)) throw evidenceError("katkaistu XML-kommentti tai CDATA");
      pos=end+endToken.length; continue;
    }
    if (xml.startsWith("<?xml",i) && !roots && !stack.length && !xml.slice(0,i).trim()) {
      const end=xml.indexOf("?>",i+5);
      if (end<0) throw evidenceError("katkaistu XML-deklaraatio");
      pos=end+2;continue;
    }
    tag.lastIndex=i;
    const m=tag.exec(xml);
    if (!m) throw evidenceError("katkaistu tai tuntematon XML-rakenne");
    pos=tag.lastIndex;
    const closing=m[0].startsWith("</"), selfClosing=m[0].endsWith("/>"), name=m[1];
    if (closing) {
      if (!new RegExp("^</"+name.replace(/[.]/g,"\\.")+"\\s*>$").test(m[0]) || stack.pop()?.name!==name)
        throw evidenceError("XML-tagien rakenne ristiriitainen");
      continue;
    }
    const inner=m[0].slice(1+name.length,selfClosing?-2:-1);
    const keys=new Set();
    let ns=stack.at(-1)?.ns??null, finlexNS=stack.at(-1)?.finlexNS??null;
    let at=0;
    while (at<inner.length && inner.slice(at).trim()) {
      attr.lastIndex=at;
      const a=attr.exec(inner);
      if (!a || keys.has(a[1])) throw evidenceError("virheellinen tai toistuva XML-attribuutti");
      keys.add(a[1]);at=attr.lastIndex;
      if(a[1]==="xmlns") {
        ns=a[2]??a[3];
        if(ns!==AXN)throw evidenceError("AKN-nimiavaruuden uudelleensidonta");
      }
      if(a[1]==="xmlns:finlex") {
        finlexNS=a[2]??a[3];
        if(finlexNS!==FINLEX_NS)throw evidenceError("Finlex-nimiavaruuden uudelleensidonta");
      }
    }
    // The existing lightweight parser matches names literally, so an
    // unprefixed evidence tag must inherit the official AKN namespace,
    // and every consumed finlex:* name must have its official binding.
    if(!name.includes(":")&&ns!==AXN||name.startsWith("finlex:")&&finlexNS!==FINLEX_NS)
      throw evidenceError("XML-nimiavaruus puuttuu tai on väärä");
    if (!stack.length && ++roots!==1) throw evidenceError("useita XML-juuria");
    if (!selfClosing) stack.push({name,ns,finlexNS});
  }
  if (stack.length || roots!==1) throw evidenceError("XML-juuri tai sulkeutuminen puuttuu");
}
async function evidenceTextHash(text) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text))),
    b=>b.toString(16).padStart(2,"0")).join("");
}
async function readOriginalEvidence(url) {
  let res;
  try {
    res=await fetch(url,{headers:{"User-Agent":"finlex-mcp/1.18 (Lakivahti HOLD)",Accept:"application/xml"},
      cache:"no-store",redirect:"manual"});
  } catch { throw evidenceError("lähdeyhteys epäonnistui"); }
  if (res.status!==200 || res.headers.has("Content-Range") || res.redirected ||
      (res.url && new URL(res.url).href!==new URL(url).href) || !res.body)
    throw evidenceError("ei kokonainen HTTP 200 samasta lähteestä");
  if (Number(res.headers.get("Content-Length"))>MAX_EVIDENCE_XML) throw evidenceError("liian suuri XML");
  const reader=res.body.getReader(), dec=new TextDecoder("utf-8",{fatal:true});
  let bytes=0, parts=[];
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>MAX_EVIDENCE_XML)throw evidenceError("liian suuri XML");
      parts.push(dec.decode(value,{stream:true}));
    }
    parts.push(dec.decode());
  } catch(e) {
    try { await reader.cancel(); } catch {}
    throw e instanceof FinlexError?e:evidenceError("katkaistu tai virheellinen XML-vastaus");
  }
  return parts.join("");
}

/**
 * One exact official original Finnish statute XML. Not a current consolidated
 * law, an effective-date interpretation, or a full-history attestation.
 * No caching/retry, schema assumptions are deliberately narrow.
 */
export async function observeOriginalStatute({year,number}={}) {
  if(!Number.isSafeInteger(year)||year<1800||year>9999||!Number.isSafeInteger(number)||number<1)
    throw evidenceError("virheellinen säädöstunnus");
  const url=originalUrl(year,number,"fin"), xml=await readOriginalEvidence(url);
  evidenceXmlEnvelope(xml);
  const doc=parseStatute(xml);
  if(!doc)throw evidenceError("säädös puuttuu");
  const only=(node,key,required=true)=>{
    const rows=node?childrenNamed(node,key):[];
    if(rows.length>1 || required&&rows.length!==1)throw evidenceError("ristiriitainen "+key);
    return rows[0]??null;
  };
  const top=only(doc.root,"akomaNtoso"), act=only(top,"act");
  if(top.attrs.xmlns!==AXN || act!==doc.act || act.attrs.contains!=="originalVersion" || act.attrs.name!=="main")
    throw evidenceError("ei täsmällinen alkuperäissäädös");
  const meta=only(act,"meta"), ident=only(meta,"identification"), work=only(ident,"FRBRWork"),
    expr=only(ident,"FRBRExpression"), manif=only(ident,"FRBRManifestation");
  const path="/akn/fi/act/statute/"+year+"/"+number, exp=path+"/fin@";
  const v=(node,key,attribute="value",required=true)=>only(node,key,required)?.attrs[attribute]??null;
  const dt=(node,name,required=true)=>{
    const d=childrenNamed(node,"FRBRdate").filter(x=>x.attrs.name===name);
    if(d.length>1||required&&d.length!==1||d.length&& !xmlDay(d[0].attrs.date))throw evidenceError("ristiriitainen "+name);
    return d[0]?.attrs.date??null;
  };
  const eli=(node,suffix)=>{
    const a=childrenNamed(node,"FRBRalias").filter(x=>x.attrs.name==="eli");
    const expected="data.finlex.fi/eli/sd/"+year+"/"+number+suffix;
    if(a.length!==1||!["http://"+expected,"https://"+expected].includes(a[0].attrs.value))throw evidenceError("ristiriitainen ELI");
    return a[0].attrs.value;
  };
  const workURI=v(work,"FRBRuri"), exprURI=v(expr,"FRBRuri"), manifestationURI=v(manif,"FRBRuri");
  const issued=dt(work,"dateIssued"), published=dt(work,"datePublished"), produced=dt(manif,"dateProduced",false);
  if(workURI!==path || exprURI!==exp || manifestationURI!==exp+".akn" ||
     v(work,"FRBRthis")!==path+"/!main" || v(expr,"FRBRthis")!==exp+"/!main" ||
     v(manif,"FRBRthis")!==exp+"/!main.xml" || v(work,"FRBRnumber")!==String(number) ||
     v(work,"FRBRcountry")!=="fi" || v(work,"FRBRsubtype")!=="statute" ||
     v(work,"FRBRauthoritative")!=="true" || v(work,"FRBRprescriptive")!=="true" ||
     v(expr,"FRBRlanguage","language")!=="fin" || v(manif,"FRBRformat")!=="xml" ||
     dt(expr,"dateIssued")!==issued || dt(expr,"datePublished")!==published ||
     dt(manif,"datePublished")!==published || issued>published)
    throw evidenceError("säädöksen tunniste, kieli tai julkaisutieto ei täsmää");
  const workELI=eli(work,"/alkup"), exprELI=eli(expr,"/alkup/fin"), manifestELI=eli(manif,"/alkup/fin/xml");
  const versionElement=only(expr,"FRBRversionNumber",false);
  const versionNumber=versionElement?.attrs.value??null;
  if(versionElement && (typeof versionNumber!=="string"||!versionNumber.trim()))throw evidenceError("virheellinen versiotieto");
  // The existing metadata reader supplies raw structured flags, but they are
  // optional in an original statute. Missing never means either in force or
  // not in force; legal application clauses require human review.
  const md=metadata(doc), prop=only(meta,"proprietary",false);
  const type=v(prop,"finlex:typeStatute","refersTo",false),category=v(prop,"finlex:categoryStatute","refersTo",false);
  const flag=v(prop,"finlex:isInForce","value",false), force=only(prop,"finlex:inForce",false);
  const dateNodes=force?findAll(force,"finlex:dateEntryIntoForce"):[];
  if(flag!==null&&!["true","false"].includes(flag)||dateNodes.length>1||dateNodes.length===1&&!xmlDay(dateNodes[0].attrs.date))
    throw evidenceError("ristiriitainen voimassaolometatieto");
  const entryDate=dateNodes[0]?.attrs.date??null;
  if(md.dateIssued!==issued||md.language!=="fin"||md.eliWork!==workELI||md.eliExpression!==exprELI||
      md.dateEntryIntoForce!==entryDate||(flag===null?md.isInForce!==null:md.isInForce!==(flag==="true")))
    throw evidenceError("metatietojen tulkinta ristiriitainen");
  // Index only candidate text anchors/hashes, not derived dates or copied
  // law text. A phrase occurrence never decides legal applicability.
  const candidates=[];
  for(const p of findAll(act,"p")){
    const txt=textOf(p), labels=[];
    if(/\btulee voimaan\b/i.test(txt))labels.push("entry_phrase");
    if(/\bsovelletaan ensimmäisen kerran\b/i.test(txt))labels.push("first_application_phrase");
    if(!labels.length)continue;
    let n=p; while(n&&!n.attrs.eId)n=n.parent;
    candidates.push({labels,anchor:n?.attrs.eId??null,paragraphTextSha256:await evidenceTextHash(txt)});
    if(candidates.length>20)throw evidenceError("liian monta aikaviitteen ehdokasta");
  }
  return {evidence:{scope:"statute-original-fin",year,number,url,workURI,expressionURI:exprURI,manifestationURI,
    workELI,expressionELI:exprELI,manifestationELI:manifestELI,versionNumber,
    dateIssued:issued,datePublished:published,dateProduced:produced,
    sourceStatus:{contains:act.attrs.contains,subtype:v(work,"FRBRsubtype"),authoritative:v(work,"FRBRauthoritative"),
      prescriptive:v(work,"FRBRprescriptive"),type,category,isInForce:flag,structuredEntryIntoForce:entryDate,listStatus:null},
    responseTextSha256:await evidenceTextHash(xml),observedAt:new Date().toISOString(),
    coverage:"unverified",reviewNeeded:true},dateReviewCandidates:candidates};
}
