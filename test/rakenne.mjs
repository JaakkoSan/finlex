// Rakenteisen tuloksen (structuredContent + outputSchema) offline-testit: ei verkkoa.
// Eduskunnan äänestykset, kuluttajariitalautakunta ja Hankeikkuna ajetaan korvikevastauksilla; sovitus, rajaus ja
// virhemuoto yksikkötestataan suoraan. Finlexin säädös- ja esitystyökalujen rakenne tarkistetaan live-savutestissä
// (node test/smoke.mjs).
import { TOOLS, callTool } from "../src/tools.js";
import { TULOSSKEEMAT, sovita, mahduta, VIRHEKOODIT } from "../src/skeemat.js";
import { tarkista } from "./skeematarkistin.mjs";

function check(cond, label) {
  console.log(`${cond ? "OK  " : "FAIL"} ${label}`);
  if (!cond) process.exitCode = 1;
}

// ---------- Korvikevastaukset ----------

const ryhmat = [["Kokoomus", "kok"], ["Perussuomalaiset", "ps"], ["SDP", "sd"]];
const edustajat = Array.from({ length: 60 }, (_, i) => ({ etunimi: `Etu${i}`, sukunimi: i === 7 ? "Testaaja" : `Suku${i}`, eduskuntaryhma: { fi: ryhmat[i % 3][0] }, edkryhmalyhenne: { fi: ryhmat[i % 3][1] }, vaalipiiri: { fi: "Uusimaa" }, kayttaytyminen: { fi: i % 5 === 0 ? "Ei" : "Jaa" } }));
const jak = (n) => ({ nimi: { fi: n }, jaa: 10, ei: 5, tyhjia: 1, poissa: 3 });
const aanestys = (id) => ({ id, istuntonumero: 104, istuntovpvuosi: 2026, istuntopvm: "2026-11-20T00:00:00", aanestysalkuaika: "2026-11-20T15:30:00", aanestysmitatoity: false, aanestysotsikko: { fi: `Äänestys ${id}` }, aanestystulos: { jaa: 100, ei: 80, tyhjia: 5, poissa: 14, yhteensa: 199 }, hallitusoppositioJakaumat: [jak("Hallitus"), jak("Oppositio")], eduskuntaryhmaJakaumat: ryhmat.map((r) => jak(r[0])), aanestystapahtumat: edustajat, kohta: { otsikko: { fi: "Hallituksen esitys" }, kasittelyotsikkonimi: { fi: "Täysistunto" }, kasittelyvaihenimi: { fi: "Ensimmäinen käsittely" }, asiakirjat: { paaasiakirjaEduskuntatunnus: { fi: "HE 151/2026 vp" } } }, puhemies: { etunimi: "Pu", sukunimi: "Hemies" } });
const json = (o, h = {}) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json", ...h } });
const paatos = (s) => ({ id: 1, date: "2025-05-01T10:00:00", slug: s, link: `https://www.kuluttajariita.fi/paatokset/${s}/`, title: { rendered: `Ratkaisu ${s}` }, teemat: [1], "paatos-asiasanat": [5], content: { rendered: `<p>Alku.</p><p><strong>Asiaselostus</strong></p><p>Lahjakortti vanheni.</p><p><strong>Lautakunnan ratkaisu</strong></p><p>Suositus.</p><p><strong>Perustelut</strong></p><p>${"Perustelu. ".repeat(20)}</p>` } });
const hanke = { kohde: { uuid: "u1", tunnus: "VM045:00/2025", tyyppi: "LAINSAADANTO", nimi: { fi: "Hanke yksi" }, tila: "KAYNNISSA", valmisteluvaihe: "VALMISTELU", asettajaUuid: "a1", asettamisPaiva: "2025-01-02", aloitusPaiva: "2025-01-02", tiivistelma: { fi: "Tiivistelmä" }, kuvaus: { fi: "Kuvaus" } }, lainsaadanto: { he: ["HE 12/2026"] }, etapit: [{ tyyppi: "LAUSUNTOKIERROS", nimi: { fi: "Lausuntokierros" }, alku: "2026-01-01", loppu: "2099-12-31", uuid: "e1" }], asiakirjaryhmat: [{ uuid: "g1", nimi: { fi: "Lausuntopyyntö" } }], asiakirjat: [{ tyyppi: "PDF", nimi: { fi: "Luonnos" }, laatimispaiva: "2026-01-01", uuid: "d1", asiakirjaryhmaUuids: ["g1"] }] };

const alkuperainenFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const u = new URL(typeof input === "string" ? input : input.url);
  if (u.host === "api.eduskunta.fi") {
    if (u.pathname.endsWith("/search")) return json({ searchMetadata: { totalResultCount: 25 }, results: Array.from({ length: 10 }, (_, i) => ({ aanestys: aanestys(`2026-104-${i + 1}`) })) });
    const m = u.pathname.match(/taysistunnot\/aanestykset\/(.+)$/);
    if (m) return decodeURIComponent(m[1]).includes("999") ? new Response("", { status: 404 }) : json(aanestys(decodeURIComponent(m[1])));
    if (u.pathname.includes("asian-aanestykset")) return json(decodeURIComponent(u.pathname).includes("HE 1/") ? [] : Array.from({ length: 70 }, (_, i) => aanestys(`2026-1-${i + 1}`)));
  }
  if (u.host === "www.kuluttajariita.fi") {
    if (u.pathname.endsWith("/teemat")) return json([{ id: 1, name: "Verkkokauppa", count: 12 }]);
    if (u.pathname.endsWith("/paatos-asiasanat")) return json([{ id: 5, name: "lahjakortti" }]);
    if (u.pathname.endsWith("/paatos")) {
      const s = u.searchParams.get("slug");
      return s ? json(s === "puuttuva" ? [] : [paatos(s)]) : json([paatos("a-1"), paatos("b-2")], { "x-wp-total": "2", "x-wp-totalpages": "1" });
    }
  }
  if (u.host === "api.hankeikkuna.fi") {
    if (u.pathname.endsWith("/asettajat")) return json({ result: [{ uuid: "a1", lyhenne: { fi: "VM" }, nimi: { fi: "Valtiovarainministeriö" }, aktiivinen: true }] });
    if (u.pathname.endsWith("/kohteet/haku")) return json({ totalHits: 1, result: [hanke] });
  }
  throw new Error(`ei yhteyttä: ${u.host}`);
};

async function kutsu(nimi, args) {
  const r = await callTool(nimi, args);
  return { ...r, teksti: r.content.map((c) => c.text).join("\n") };
}
const sk = (nimi, r) => tarkista(TULOSSKEEMAT[nimi], r.structuredContent);

// 1. outputSchema on jokaisella työkalulla: juuri type object, oneOf tulos/virhe
for (const t of TOOLS) {
  const o = t.outputSchema;
  check(o?.type === "object" && Array.isArray(o.oneOf) && o.oneOf.length >= 2, `${t.name}: outputSchema (juuri object, oneOf tulos/virhe)`);
  const v = o?.oneOf?.at(-1).properties?.virhe?.properties?.koodi?.enum;
  check(JSON.stringify(v) === JSON.stringify(VIRHEKOODIT), `${t.name}: virhekoodit ${VIRHEKOODIT.join("|")}`);
}
check(Object.keys(TULOSSKEEMAT).length === TOOLS.length && TOOLS.every((t) => TULOSSKEEMAT[t.name]), `tulosskeema jokaiselle työkalulle (${TOOLS.length})`);

// 2. Äänestykset: yksittäinen, asian äänestykset ja haku
{
  const a = await kutsu("eduskunnan_aanestykset", { aanestys: "2026-104-1", edustaja: "Etu7 Testaaja", ryhma: "kok" });
  const d = a.structuredContent;
  check(!a.isError && sk("eduskunnan_aanestykset", a).length === 0 && d.aanestykset.length === 1 && d.lahde.nimi && d.lahde.linkki && d.lahde.haettu, `aanestys: rakenne ja lähde {nimi, linkki, haettu} ${sk("eduskunnan_aanestykset", a).slice(0, 3)}`);
  check(d.aanestykset[0].aanet.length === 20 && d.aanestykset[0].ryhmat.length === 3 && d.aanestykset[0].edustajan_aani?.includes("Etu7"), "aanestys: edustajien äänet, ryhmät ja edustajan ääni");
  check(a.teksti.includes("Äänestys 2026-104-1") && a.teksti.includes("Lähde:"), "aanestys: teksti ennallaan");
  const b = await kutsu("eduskunnan_aanestykset", { asia: "HE 151/2026 vp" });
  check(sk("eduskunnan_aanestykset", b).length === 0 && b.structuredContent.yhteensa === 70 && b.structuredContent.aanestykset.length === 60 && b.structuredContent.huomautukset.length === 1, "asian äänestykset: 60 riviä ja huomautus lopusta");
  check(JSON.stringify(b.structuredContent).length <= 60_000, "asian äänestykset: mahtuu 60 000 merkin budjettiin");
  const c = await kutsu("eduskunnan_aanestykset", { hakusana: "budjetti", sivu: 2 });
  check(sk("eduskunnan_aanestykset", c).length === 0 && c.structuredContent.lisaa === true && c.structuredContent.sivu === 2, "äänestyshaku: sivu ja lisää");
  const e = await kutsu("eduskunnan_aanestykset", { asia: "HE 1/2026 vp" });
  check(sk("eduskunnan_aanestykset", e).length === 0 && e.structuredContent.yhteensa === 0 && e.structuredContent.aanestykset.length === 0, "asia ilman äänestyksiä: tyhjä lista, ei virhe");
}

// 3. Kuluttajariitalautakunta ja Hankeikkuna: haku (hakutulos) ja asiakirja
{
  const t = await kutsu("hae_kril_ratkaisuja", {});
  check(sk("hae_kril_ratkaisuja", t).length === 0 && t.structuredContent.tulokset[0].tyyppi === "teema", "kril teemat: hakutulosmuoto");
  const h = await kutsu("hae_kril_ratkaisuja", { hakusana: "lahjakortti" });
  check(sk("hae_kril_ratkaisuja", h).length === 0 && h.structuredContent.osumia_yhteensa === 2 && h.structuredContent.tulokset.length === 2, "kril haku: osumat ja tulokset");
  for (const [args, nakyma] of [[{ tunnus: "lahjakortin-voimassaolo" }, "yleiskuva"], [{ tunnus: "lahjakortin-voimassaolo", osa: "kaikki" }, "teksti"], [{ tunnus: "lahjakortin-voimassaolo", osa: "perustelut" }, "osa"], [{ tunnus: "lahjakortin-voimassaolo", hakusana: "lahjakortti" }, "haku"]]) {
    const r = await kutsu("kril_ratkaisu", args);
    check(sk("kril_ratkaisu", r).length === 0 && r.structuredContent.nakyma === nakyma && r.structuredContent.lahde.linkki.startsWith("https://"), `kril_ratkaisu ${JSON.stringify(args)}: näkymä ${nakyma}`);
  }
  const hk = await kutsu("hae_lainvalmisteluhankkeita", { hakusana: "hanke" });
  check(sk("hae_lainvalmisteluhankkeita", hk).length === 0 && hk.structuredContent.tulokset[0].tunnus === "VM045:00/2025", "hankehaku: hakutulosmuoto");
  const hd = await kutsu("lainvalmisteluhanke", { hanke: "VM045:00/2025" });
  check(sk("lainvalmisteluhanke", hd).length === 0 && !hd.isError, "hanke: asiakirjamuoto");
}

// 4. Virheet: sama teksti, rakenteinen virhe oikealla koodilla
{
  const tapaukset = [
    ["eduskunnan_aanestykset", { aanestys: "abc" }, "syote"],
    ["eduskunnan_aanestykset", { aanestys: "2026-104-999" }, "ei_loydy"],
    ["eduskunnan_aanestykset", {}, "syote"],
    ["hae_kril_ratkaisuja", { sivu: 500, hakusana: "x" }, "syote"],
    ["hae_kril_ratkaisuja", { teema: "olematon" }, "ei_loydy"],
    ["kril_ratkaisu", { tunnus: "puuttuva" }, "ei_loydy"],
    ["kril_ratkaisu", { tunnus: "!!" }, "syote"],
    ["lainvalmisteluhanke", { hanke: "x" }, "syote"],
  ];
  for (const [n, args, koodi] of tapaukset) {
    const r = await kutsu(n, args);
    const v = r.structuredContent?.virhe;
    check(r.isError && v?.koodi === koodi && v.viesti === r.teksti && sk(n, r).length === 0, `${n} ${JSON.stringify(args)}: virhe ${koodi}, viesti = teksti`);
  }
  // Lähdevirhe: korvike ei vastaa (muu isäntä) -> lahde
  const r = await kutsu("hae_men_lausuntoja", { hakusana: "x" });
  check(r.isError && r.structuredContent?.virhe?.koodi === "lahde" && sk("hae_men_lausuntoja", r).length === 0, "lähdevirhe: koodi lahde");
  const tuntematon = await callTool("ei_ole_tyokalu", {});
  check(tuntematon.isError && tuntematon.structuredContent === undefined && tuntematon.content[0].text === "Tuntematon työkalu: ei_ole_tyokalu", "tuntematon työkalu: vanha teksti");
}

// 5. Sovitus: ei-merkkijonoarvot, tyhjät, ääriarvot (150 000 merkin kentät)
{
  const s = TULOSSKEEMAT.hae_pykala;
  const iso = "x".repeat(150_000);
  const d = sovita(
    { lahde: { nimi: iso, linkki: iso, haettu: "t" }, tunnus: 123, otsikko: iso, nakyma: "pykala", tiedot: [{ nimi: iso, arvo: iso }], huomautukset: [iso], sisallys: [], osumat: [{ kohta: iso, ote: iso }], osumia_yhteensa: "4", vaihtoehdot: [], ryhmat: [], liitteet: [], teksti: iso },
    s,
  );
  check(d.tunnus === "123" && d.osumia_yhteensa === 4, "sovita: luku -> merkkijono ja merkkijono -> kokonaisluku");
  check(d.teksti.length === 50_001 && d.teksti.endsWith("…"), "sovita: säädöksen teksti rajattu 50 000 merkkiin");
  check(d.otsikko.length === 601 && d.lahde.nimi.length === 1001 && d.lahde.linkki.length === 2001 && d.tiedot[0].arvo.length === 3001, "sovita: muut merkkijonot rajattu (otsikko 600, nimi 1000, linkki 2000, arvo 3000)");
  check(d.osumat[0].ote.length === 1001 && d.osumat[0].kohta.length === 601 && d.huomautukset[0].length === 1001, "sovita: osuman ote, kohta ja huomautus rajattu");
  const tyhja = sovita({ virhe: { koodi: "syote", viesti: "v".repeat(5000) } }, s);
  check(tyhja.virhe.viesti.length === 2001, "sovita: virheen viesti rajattu 2000 merkkiin");
  const lista = sovita({ lahde: { nimi: "a", linkki: "b", haettu: "c" }, haku: null, sivu: "2", osumia_yhteensa: null, lisaa: true, huomautukset: [], tulokset: Array.from({ length: 800 }, (_, i) => ({ tunnus: String(i), otsikko: "o", paiva: null, tyyppi: null, kuvaus: null, linkki: null, tiedot: Array.from({ length: 100 }, () => ({ nimi: "n", arvo: "a" })) })) }, TULOSSKEEMAT.hae_saadoksia);
  check(lista.tulokset.length === 300 && lista.tulokset[0].tiedot.length === 40 && lista.sivu === 2, "sovita: tulosluettelo 300, tiedot 40, merkkijono -> kokonaisluku");
  const tyhjaTeksti = sovita({ tunnus: "   ", teksti: "" }, { type: "object", properties: { tunnus: { anyOf: [{ type: "string" }, { type: "null" }] }, teksti: { anyOf: [{ type: "string" }, { type: "null" }] } } });
  check(tyhjaTeksti.tunnus === null && tyhjaTeksti.teksti === null, "sovita: pelkät välilyönnit ja tyhjä -> null kun skeema sallii");
}

// 6. Ääriarvot kaikille työkaluille: skeemasta muodostettu täysi data (150 000 merkin kentät, 2000 alkion listat)
{
  const ISO = "x".repeat(150_000); // sama merkkijono kaikissa kentissä (muisti)
  const taytto = (sk, syvyys = 0) => {
    if (sk.anyOf) return taytto(sk.anyOf.find((a) => a.type !== "null") ?? sk.anyOf[0], syvyys);
    if (sk.type === "string") return ISO;
    if (sk.type === "integer") return 7;
    if (sk.type === "boolean") return true;
    if (sk.type === "array") return Array.from({ length: syvyys === 0 ? 2000 : 150 }, () => taytto(sk.items, syvyys + 1));
    if (sk.type === "object") return Object.fromEntries(Object.entries(sk.properties ?? {}).map(([k, v]) => [k, taytto(v, syvyys)]));
    return null;
  };
  for (const [nimi, sk] of Object.entries(TULOSSKEEMAT)) {
    for (const [i, haara] of sk.oneOf.filter((h) => !h.properties?.virhe).entries()) {
      const d = mahduta(sovita(taytto(haara), sk));
      const koko = JSON.stringify(d).length;
      const v = tarkista(sk, d);
      check(koko <= 60_000 && v.length === 0 && (d.lahde?.nimi ?? "").length > 0, `${nimi}[${i}]: 150 000 merkin kentät ja 2000 alkion listat mahtuvat budjettiin (${koko} merkkiä) ${v.slice(0, 2)}`);
    }
  }
  const pitkaVirhe = mahduta(sovita({ virhe: { koodi: "yleinen", viesti: "v".repeat(150_000) } }, TULOSSKEEMAT.hae_pykala));
  check(JSON.stringify(pitkaVirhe).length <= 60_000 && pitkaVirhe.virhe.koodi === "yleinen", "virheen viesti mahtuu budjettiin");
}

// 7. Rakenne skalaarikentässä: merkkijonoksi tai null
{
  const d = sovita({ lahde: { nimi: "a", linkki: "b", haettu: "c" }, haku: { a: 1 }, sivu: [3], osumia_yhteensa: { n: 1 }, lisaa: "x", huomautukset: [], tulokset: [{ tunnus: 5, otsikko: ["x"], paiva: { d: 1 }, tyyppi: null, kuvaus: null, linkki: null, tiedot: [{ nimi: { n: 1 }, arvo: 7 }] }] }, TULOSSKEEMAT.hae_ratkaisuja);
  check(d.haku === '{"a":1}' && d.sivu === null && d.osumia_yhteensa === null && d.tulokset[0].tunnus === "5" && d.tulokset[0].otsikko === '["x"]' && d.tulokset[0].tiedot[0].arvo === "7", "sovita: olio tai lista skalaarikentässä -> JSON-merkkijono tai null");
  const v = tarkista(TULOSSKEEMAT.hae_ratkaisuja, d);
  check(v.length === 0, `sovita: skalaarisovituksen jälkeen skeeman mukainen ${v.slice(0, 3)}`);
}

globalThis.fetch = alkuperainenFetch;
