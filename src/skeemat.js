// Rakenteisen tuloksen (structuredContent) skeemat ja sovitus. Tekstitulosteet muodostetaan tools.js:ssä ennallaan;
// tässä tiedostossa vain rakenteisen kopion kuvaus (outputSchema), sovitus skeemaan ja rajaus.
//
// Työkalut jakautuvat kolmeen tulosmuotoon: haku (tulosluettelo), asiakirja (yksi säädös, asiakirja tai ratkaisu)
// ja äänestykset. Jokaisella työkalulla on oma outputSchema-olionsa, mutta muoto on ryhmän yhteinen.

export const VIRHEKOODIT = ["syote", "ei_loydy", "raja", "lahde", "yleinen"];

const S = { type: "string" };
const SN = { anyOf: [{ type: "string" }, { type: "null" }] };
const I = { type: "integer" };
const IN = { anyOf: [{ type: "integer" }, { type: "null" }] };
const B = { type: "boolean" };
const lista = (items) => ({ type: "array", items });
const olio = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required });

const LAHDE = olio({ nimi: S, linkki: S, haettu: S });
const VIRHE = olio({ koodi: { type: "string", enum: VIRHEKOODIT }, viesti: S });

/** Skeema: onnistunut tulos tai { virhe }. Juurella type object; haarat sulkevat toisensa pois (pakolliset kentät). */
const virheTai = (...tulokset) => ({
  type: "object",
  oneOf: [...tulokset, olio({ virhe: VIRHE })],
});

const TIETO = olio({ nimi: S, arvo: S });
const OSUMA = olio({ kohta: S, ote: S });
const SISALLYS = olio({ taso: I, otsikko: S, merkkeja: IN });
const RYHMA = olio({ nimi: S, yhteensa: I, kohteet: lista(S) });
const LIITE = olio({ nimi: S, linkki: SN });
const HAKUTULOS = olio({ tunnus: SN, otsikko: S, paiva: SN, tyyppi: SN, kuvaus: SN, linkki: SN, tiedot: lista(TIETO) });

/** Hakutyökalu: tulosluettelo (tai hakua ohjaava luettelo, esim. teemat). */
const hakuSkeema = () =>
  virheTai(
    olio({
      lahde: LAHDE,
      haku: SN,
      sivu: IN,
      osumia_yhteensa: IN,
      lisaa: B,
      tulokset: lista(HAKUTULOS),
      huomautukset: lista(S),
    }),
  );

/** Asiakirjatyökalu: yksi säädös, asiakirja tai ratkaisu. nakyma kertoo, mitä tuloksessa on (yleiskuva, osa, haku, ...). */
const asiakirjaSkeema = () =>
  virheTai(
    olio({
      lahde: LAHDE,
      tunnus: SN,
      otsikko: SN,
      nakyma: S,
      tiedot: lista(TIETO),
      huomautukset: lista(S),
      sisallys: lista(SISALLYS),
      osumat: lista(OSUMA),
      osumia_yhteensa: IN,
      vaihtoehdot: lista(S),
      ryhmat: lista(RYHMA),
      liitteet: lista(LIITE),
      teksti: SN,
    }),
  );

const JAKAUMA = olio({ nimi: S, jaa: I, ei: I, tyhjia: I, poissa: I });
const AANESTYS = olio({
  tunnus: S,
  aika: SN,
  asia: SN,
  kasittely: SN,
  otsikko: SN,
  mitatoity: B,
  tulos: { anyOf: [JAKAUMA, { type: "null" }] },
  hallitus_oppositio: lista(JAKAUMA),
  ryhmat: lista(JAKAUMA),
  erottautuneet: lista(S),
  aanet: lista(olio({ nimi: S, ryhma: SN, vaalipiiri: SN, aani: S })),
  edustajan_aani: SN,
  linkki: SN,
});

const aanestysSkeema = () =>
  virheTai(
    olio({
      lahde: LAHDE,
      haku: SN,
      asia: SN,
      yhteensa: IN,
      sivu: IN,
      lisaa: B,
      aanestykset: lista(AANESTYS),
      huomautukset: lista(S),
    }),
  );

const HAUT = [
  "hae_saadoksia",
  "hae_ratkaisuja",
  "hae_hallituksen_esityksia",
  "hae_eduskunnan_asiakirjoja",
  "hae_lainvalmisteluhankkeita",
  "hae_tyoehtosopimuksia",
  "hae_viranomaismaarayksia",
  "viranomaistiedotteet",
  "hae_vero_ohjeita",
  "hae_viranomaisohjeita",
  "hae_kila_lausuntoja",
  "hae_kril_ratkaisuja",
  "hae_men_lausuntoja",
];
const ASIAKIRJAT = [
  "saados_tiedot",
  "hae_pykala",
  "etsi_saadoksesta",
  "hae_ratkaisu",
  "hallituksen_esitys",
  "etsi_hallituksen_esityksesta",
  "eduskuntakasittely",
  "eduskunnan_asiakirja",
  "kirjallinen_kysymys",
  "lainvalmisteluhanke",
  "lainvalmistelun_asiakirja",
  "tyoehtosopimus",
  "viranomaismaarays",
  "viranomaistiedote",
  "viranomaisohje",
  "kila_lausunto",
  "kril_ratkaisu",
  "men_lausunto",
];

export const TULOSSKEEMAT = {
  ...Object.fromEntries(HAUT.map((n) => [n, hakuSkeema()])),
  ...Object.fromEntries(ASIAKIRJAT.map((n) => [n, asiakirjaSkeema()])),
  eduskunnan_aanestykset: aanestysSkeema(),
};

// ---------- Sovitus skeemaan ja rajaus ----------
// Ulkoinen data voi olla odottamattoman tyyppistä tai mielivaltaisen pitkää. Rakenteeseen viedään skeemaan sovitettu ja
// rajattu kopio; teksti muodostetaan täydestä datasta, joten tekstitulosteet eivät muutu.

export const MAX_KENTTA = 300;
const MAX_LISTA = 200;
const AVAIN_RAJAT = {
  teksti: 50_000, // säädöksen, asiakirjan tai ratkaisun teksti: sama raja kuin tekstitulosteessa (50 000 merkkiä)
  ote: 1000,
  arvo: 3000,
  nimi: 1000,
  viesti: 2000,
  kuvaus: 1000,
  otsikko: 600,
  kohteet: 600,
  kohta: 600,
  tulos: 600,
  asia: 1000,
  huomautukset: 1000,
  hallitus_oppositio: 600,
};
const LISTA_RAJAT = {
  tulokset: 300,
  tiedot: 40,
  osumat: 100,
  sisallys: 400,
  ryhmat: 20,
  kohteet: 100,
  vaihtoehdot: 50,
  liitteet: 50,
  huomautukset: 20,
  aanestykset: 100,
  erottautuneet: 100,
  aanet: 250,
};
const URL_AVAIN = /(^|_)(url|linkki|linkki_verkossa|haku_verkossa)$/;

const onTavallinenOlio = (x) => x !== null && typeof x === "object" && Object.getPrototypeOf(x) === Object.prototype;
const sallii = (s, t) => s?.type === t || (Array.isArray(s?.anyOf) && s.anyOf.some((a) => a.type === t));

/** Valitsee skeeman haaran arvon mukaan (oneOf: virhe tai tulos, jonka pakolliset kentät arvolla on; anyOf: arvon tyyppi). */
function haara(s, v) {
  if (!s) return s;
  if (Array.isArray(s.oneOf)) {
    const o = onTavallinenOlio(v);
    if (o && "virhe" in v) return s.oneOf.find((a) => a.properties?.virhe) ?? s.oneOf.at(-1);
    const tulokset = s.oneOf.filter((a) => !a.properties?.virhe);
    return (o && tulokset.find((a) => (a.required ?? []).every((k) => k in v))) || tulokset[0];
  }
  if (Array.isArray(s.anyOf)) {
    const laji = Array.isArray(v) ? "array" : typeof v === "number" ? ["integer", "number"] : typeof v === "string" ? "string" : typeof v === "boolean" ? "boolean" : "object";
    const lajit = [].concat(laji);
    return s.anyOf.find((a) => lajit.includes(a.type)) ?? s.anyOf.find((a) => a.type !== "null") ?? s.anyOf[0];
  }
  return s;
}

function raja(avain, v) {
  const max = AVAIN_RAJAT[avain] ?? (URL_AVAIN.test(String(avain)) ? 2000 : MAX_KENTTA);
  return v.length > max ? `${v.slice(0, max)}…` : v;
}

export function sovita(v, skeema, avain = "") {
  if (v === undefined || v === null) return v === undefined ? null : v;
  const nullable = sallii(skeema, "null");
  const s = haara(skeema, v);
  // Skeema ei salli taulukkoa tai oliota (esim. lähde antoi skalaarin tilalle rakenteen): merkkijonoksi tai null.
  if (s && (s.type || s.anyOf) && ((Array.isArray(v) && s.type !== "array") || (onTavallinenOlio(v) && s.type !== "object"))) {
    if (s.type === "string") return raja(avain, JSON.stringify(v) ?? "");
    return nullable ? null : s.type === "boolean" ? false : s.type === "integer" || s.type === "number" ? 0 : null;
  }
  if (Array.isArray(v)) return v.slice(0, LISTA_RAJAT[avain] ?? MAX_LISTA).map((x) => sovita(x, s?.items, avain));
  if (onTavallinenOlio(v)) {
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = sovita(x, s?.properties?.[k], k);
    return o;
  }
  if (s?.type === "boolean" && typeof v !== "boolean") return typeof v === "string" ? !["", "false", "ei", "0"].includes(v.trim().toLowerCase()) : Boolean(v);
  const luku = s?.type === "integer" || s?.type === "number";
  if (typeof v === "string") {
    if (luku) {
      const n = v.trim() === "" ? NaN : Number(v);
      return Number.isFinite(n) ? (s.type === "integer" ? Math.trunc(n) : n) : nullable ? null : 0;
    }
    return v.trim() === "" && nullable ? null : raja(avain, v);
  }
  if (typeof v === "number" || typeof v === "boolean") {
    if (s?.type === "string") return raja(avain, String(v));
    if (luku && typeof v === "boolean") return nullable ? null : 0;
    if (luku && typeof v === "number") return Number.isFinite(v) ? (s.type === "integer" ? Math.trunc(v) : v) : nullable ? null : 0;
  }
  return v;
}

// ---------- Kokonaisbudjetti ----------

export const BUDJETTI = 60_000;
const SUOJATTU = "teksti"; // artiklan, liitteen tai tuomion kohtien teksti saa pysyä 50 000 merkin rajassa

function kerays(x, avain, ylempi, ulos) {
  if (typeof x === "string") ulos.push({ laji: "s", ylempi, avain, koko: x.length, suojattu: avain === SUOJATTU });
  else if (Array.isArray(x)) {
    ulos.push({ laji: "a", ylempi, avain, koko: JSON.stringify(x).length, n: x.length });
    x.forEach((y, i) => kerays(y, i, x, ulos));
  } else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) kerays(y, k, x, ulos);
}

/** Lyhentää pisimpiä kenttiä ja listoja, kunnes tulos mahtuu budjettiin (lähde, virhe ja lyhyet kentät säilyvät). */
export function mahduta(d, budjetti = BUDJETTI) {
  for (let i = 0; i < 400 && JSON.stringify(d).length > budjetti; i++) {
    const ehdokkaat = [];
    kerays(d, null, null, ehdokkaat);
    const sopivat = ehdokkaat.filter((e) => e.ylempi && ((e.laji === "s" && e.koko > 100) || (e.laji === "a" && e.n > 1)));
    const vapaat = sopivat.filter((e) => !e.suojattu);
    const e = (vapaat.length ? vapaat : sopivat).sort((a, b) => b.koko - a.koko)[0];
    if (!e) break;
    if (e.laji === "a") e.ylempi[e.avain] = e.ylempi[e.avain].slice(0, Math.ceil(e.n / 2));
    else {
      const arvo = e.ylempi[e.avain];
      e.ylempi[e.avain] = `${arvo.replace(/…$/, "").slice(0, Math.max(100, Math.floor(arvo.length / 2)))}…`;
    }
  }
  return d;
}
