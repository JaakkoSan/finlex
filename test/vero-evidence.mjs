// HOLD: existing Vero adapter surface with fake provider only; no live data.
import assert from "node:assert/strict";
import { test } from "node:test";
import { veroSearch, veroGuide, veroFindDiaari } from "../src/tiedotteet.js";

const opt={evidence:true,rootFilter:114,query:"",sort:1,all:true,page:1,pageSize:2};
const row=(id=101,latest=true,scope=114)=>({
  ContentId:id,Title:"TEST-ohje",Date:"30.12.2026",
  FriendlyUrl:scope===114?"/syventavat-vero-ohjeet/ohje-hakusivu/TEST/"+id+"/":"/tulorekisteri/TEST/"+id+"/",
  IsLatestVersion:latest,ContentType:"Instruction",ContentTypeLocalized:"Ohje",
});
const payload=(rows=[],total=rows.length,hasMore=false)=>({Hits:rows,TotalCount:total,HasMore:hasMore});
let wire=[];
function fake(body,status=200) {
  wire=[];globalThis.fetch=async (url,options)=>{
    wire.push({url,options});return new Response(typeof body==="string"?body:JSON.stringify(body),{status});
  };
}
const doc=(id,issuer="30.12.2026",diaari="VH/101/00.01.00/2026",replaces="VH/100/00.01.00/2025")=>
  `<html><head><meta content="${id}" name="pageID"></head><body><h1>TEST</h1>
   <div class="page-version"><dl><dt>Antopäivä</dt><dd>${issuer}</dd><dt>Diaarinumero</dt><dd>${diaari}</dd>
   <dt>Voimassaolo</dt><dd>30.12.2026 alkaen</dd>${replaces?"<dt>Korvaa ohjeen</dt><dd>"+replaces+"</dd>":""}</dl></div>
   <article><div class="main-body"><p>TEST</p><h2>1 Testi</h2><p>Keksitty teksti.</p></div></article></body></html>`;
test("ordinary search same normal output and valid authoritative zero",async()=>{
 fake(payload([row(101,false)]));const r=await veroSearch();
 assert.deepEqual(Object.keys(r).sort(),["hasMore","hits","total"]);
 assert.equal(r.hits[0].latest,false);assert.equal(r.hits[0].date,"2026-12-30");assert(!("contentId" in r.hits[0]));
 fake(payload());assert.deepEqual(await veroSearch(),{total:0,hasMore:false,hits:[]});
});
for(const [name,body,status] of [["404",{},404],["invalid JSON","not json",200],["error JSON",{error:"TEST"},200],["missing total/hasMore",{Hits:[row()]},200],["malformed Hits",{Hits:{},TotalCount:0,HasMore:false},200],["missing explicit latest",payload([{...row(),IsLatestVersion:undefined}]),200]]) {
 test("ordinary search fails closed: "+name,async()=>{fake(body,status);await assert.rejects(veroSearch);});
}
test("root 114 keeps explicit source ids, raw dates and fresh page observation",async()=>{
 fake(payload([row(101),row(102,false)],3,true));
 const r=await veroSearch(opt),u=new URL(wire[0].url);
 assert.equal(u.searchParams.get("rootFilter"),"114");assert.equal(u.searchParams.get("showAllVersions"),"true");
 assert.equal(wire[0].options.redirect,"manual");assert.equal(wire[0].options.cache,"no-store");
 assert.deepEqual(r.hits.map(x=>[x.contentId,x.rawLatest]),[[101,true],[102,false]]);
 assert.equal(r.hits[0].rawDate,"30.12.2026");assert.equal(r.evidence.coverage,"unverified");
 assert.equal(r.evidence.returned,2);assert.equal(r.evidence.totalCount,3);assert.equal(r.evidence.hasMore,true);
 assert.match(r.evidence.responseTextSha256,/^[a-f0-9]{64}$/);
});
test("root 62616 second page, no cross-root mixing",async()=>{
 fake(payload([row(201,true,62616)],3,false));
 const r=await veroSearch({...opt,rootFilter:62616,page:2});
 assert.equal(r.hits[0].contentId,201);assert.equal(r.evidence.page,2);
 assert.equal(new URL(wire[0].url).searchParams.get("rootFilter"),"62616");
 fake(payload([row(101,true,114)]));await assert.rejects(()=>veroSearch({...opt,rootFilter:62616}));
});
for(const [name,body] of [["duplicate ids",payload([row(),row()])],["absent id",payload([{...row(),ContentId:undefined}])],["invalid date",payload([{...row(),Date:"31.2.2026"}])],["bad count",payload([row()],3,true)],["inconsistent final",payload([row()],3,false)],["foreign host",payload([{...row(),FriendlyUrl:"https://example.invalid/syventavat-vero-ohjeet/TEST"}])]]) {
 test("evidence denies "+name,async()=>{fake(body);await assert.rejects(()=>veroSearch(opt));});
}
test("cached normal page cannot be claimed as fresh evidence",async()=>{
 let cached=0;globalThis.caches={default:{match:async()=>{cached++;return new Response(JSON.stringify(payload([row(100)])));},put:async()=>{}}};
 try {
  fake(payload([row(101)]));
  const ordinary=await veroSearch();assert(ordinary.hits[0].url.endsWith("/100/"));assert.equal(cached,1);
  const r=await veroSearch(opt);assert.equal(r.hits[0].contentId,101);assert.equal(cached,1);assert.equal(wire.length,1);
 } finally {delete globalThis.caches;}
});
test("strict guide uses exact page identity and preserves replacement diaari",async()=>{
 fake(doc(101));const g=await veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",{evidence:true,rootFilter:114,contentId:101});
 assert.equal(g.evidence.contentId,101);assert.equal(g.evidence.diaari,"VH/101/00.01.00/2026");assert.deepEqual(g.evidence.replacesDiaari,["VH/100/00.01.00/2025"]);
 assert.equal(g.evidence.issued,"30.12.2026");assert.match(g.evidence.validity,/30\.12\.2026/);assert.equal(g.evidence.coverage,"unverified");
 assert.equal(g.meta.find(([k])=>k==="Korvaa ohjeen")[1],"VH/100/00.01.00/2025");
 fake(doc(100,"1.1.2025","VH/100/00.01.00/2025",null));
 const prev=await veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/100/",{evidence:true,rootFilter:114,contentId:100});
 assert.equal(g.evidence.replacesDiaari[0],prev.evidence.diaari);
});
for(const [name,body] of [["mismatched page ID",doc(100)],["missing diaari",doc(101,"30.12.2026","")],["unknown predecessor",doc(101,"30.12.2026","VH/101/00.01.00/2026","TEST")],["missing version block","<html><article>TEST</article></html>"]]) {
 test("strict guide rejects "+name,async()=>{fake(body);await assert.rejects(()=>veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",{evidence:true,rootFilter:114,contentId:101}));});
}
test("ordinary guide retains existing object shape and text",async()=>{
 fake(doc(101));const g=await veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/");
 assert.equal(g.title,"TEST");assert.equal(g.sections[0].num,"1");assert(!("evidence" in g));
});
test("same TotalCount across successive reads but changed ContentId never proves coverage",async()=>{
 fake(payload([row(101),row(102)],3,true));const a=await veroSearch(opt);
 fake(payload([row(103),row(102)],3,true));const b=await veroSearch(opt);
 assert.equal(a.evidence.totalCount,b.evidence.totalCount);assert.notEqual(a.evidence.responseTextSha256,b.evidence.responseTextSha256);
 assert.equal(a.evidence.coverage,"unverified");assert.equal(b.evidence.coverage,"unverified");
});
test("strict guide rejects duplicate explicit version fields",async()=>{
 const source=doc(101);
 for(const twin of [
  "<dt>Diaarinumero</dt><dd>VH/999/00.01.00/2026</dd>",
  "<dt>Antopäivä</dt><dd>1.1.2025</dd>",
  "<dt>Voimassaolo</dt><dd>Toistaiseksi</dd>",
  "<dt>Korvaa ohjeen</dt><dd>VH/999/00.01.00/2025</dd>",
  "<dt>Diaarinumero</dt><dd></dd>"
 ]) {
  fake(source.replace("</dl>",twin+"</dl>"));
  await assert.rejects(()=>veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",{evidence:true,rootFilter:114,contentId:101}));
 }
});
test("strict guide rejects duplicate pageID attributes and explicit non-Finnish document",async()=>{
 for(const bad of [
  doc(101).replace('content="101"','content="100" content="101"'),
  doc(101).replace('name="pageID"','name="OTHER" name="pageID"'),
  doc(101).replace('<html>','<html lang="sv">'),
  doc(101).replace('<html>','<html lang="sv" lang="fi">'),
  doc(101).replace('<html>','<html lang=sv>'),
 ]) {
  fake(bad);await assert.rejects(()=>veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",{evidence:true,rootFilter:114,contentId:101}));
 }
});
test("strict search requires real observed Instruction type, ordinary search unchanged",async()=>{
 fake(payload([{...row(),ContentType:"News"}]));await assert.rejects(()=>veroSearch(opt));
 assert.equal((await veroSearch()).hits.length,1);
 fake(payload([row()]));assert.equal((await veroSearch(opt)).hits[0].rawType,"Instruction");
});
test("indefinite validity remains raw and unverified, normal guide shape unchanged",async()=>{
 fake(doc(101).replace('<html>','<html lang="fi">').replace('30.12.2026 alkaen','Toistaiseksi'));
 const g=await veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",{evidence:true,rootFilter:114,contentId:101});
 assert.equal(g.evidence.validity,"Toistaiseksi");assert.equal(g.evidence.coverage,"unverified");
});
test("ordinary search cannot accept internally inconsistent page metadata or report false complete diaari search",async()=>{
 fake(payload([],2,false));await assert.rejects(()=>veroSearch());
 fake(payload([],2,false));await assert.rejects(()=>veroFindDiaari("VH/101/00.01.00/2026"));
 fake(payload([row(101)],2,false));await assert.rejects(()=>veroSearch());
 fake(payload([],2,false));assert.deepEqual(await veroSearch({page:2,pageSize:2}),{total:2,hasMore:false,hits:[]});
 fake(payload());const r=await veroFindDiaari("VH/101/00.01.00/2026");assert.equal(r.complete,true);assert.equal(r.hit,null);
});
test("ordinary type 8/9/10 retain existing shape without Instruction-only constraint",async()=>{
 for(const [type,raw] of [[8,"VeroVerdict"],[9,"TESTStatement"],[10,"TESTPreliminaryRuling"]]){
  fake(payload([{...row(),ContentType:raw,ContentTypeLocalized:raw}]));
  const r=await veroSearch({types:[type]});assert.equal(r.hits[0].type,raw);assert(!("evidence" in r));
  assert.equal(new URL(wire[0].url).searchParams.get("typeId"),String(type));
 }
});
test("strict guide rejects truncated version block hiding duplicate outside 6000 characters",async()=>{
 const long=doc(101).replace("</dl>"," ".repeat(6000)+"<dt>Diaarinumero</dt><dd>VH/999/00.01.00/2026</dd></dl>");
 fake(long);await assert.rejects(()=>veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",{evidence:true,rootFilter:114,contentId:101}),/päättymisraja/);
 const legacy=await veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/");
 assert.equal(legacy.meta.find(([k])=>k==="Diaarinumero")[1],"VH/101/00.01.00/2026");
});
test("old guide version root closes within budget while article lies outside, metadata stays exact",async()=>{
 const older=doc(100,"1.1.2025","VH/100/00.01.00/2025",null)
  .replace('<div class="page-version"><dl>','<div class="page-version"><div class="page-version__version-notice">TEST</div><div class="page-version__info"><div class="page-version__info--row"><dl>')
  .replace('</dl></div>','</dl></div></div></div>'+" ".repeat(12000));
 fake(older);const g=await veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/100/",{evidence:true,rootFilter:114,contentId:100});
 assert.equal(g.evidence.diaari,"VH/100/00.01.00/2025");assert.equal(g.evidence.issued,"1.1.2025");assert.equal(g.evidence.coverage,"unverified");
});
test("strict root cannot close inside comment or quoted attribute crossing budget",async()=>{
 const source=doc(100,"1.1.2025","VH/100/00.01.00/2025",null);
 for(const hidden of [
  "<!-- </div>"+" ".repeat(6000)+"-->",
  '<span data-test="</div>'+" ".repeat(6000)+'">TEST</span>'
 ]) {
  const x=source.replace("</dl>",hidden+"<dt>Diaarinumero</dt><dd>VH/999/00.01.00/2026</dd></dl>");
  fake(x);await assert.rejects(()=>veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/100/",{evidence:true,rootFilter:114,contentId:100}),/katkaistu/);
 }
});
test("closed small comments and quoted angle brackets do not create fake div boundaries",async()=>{
 const x=doc(100,"1.1.2025","VH/100/00.01.00/2025",null)
  .replace("</dl>",'<!-- </div> --><span data-test="</div>">TEST</span></dl>');
 fake(x);const g=await veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/100/",{evidence:true,rootFilter:114,contentId:100});
 assert.equal(g.evidence.diaari,"VH/100/00.01.00/2025");assert.equal(g.evidence.coverage,"unverified");
});

// The ordinary MCP tool must distinguish a real empty result from a
// missing or inconsistent provider response, and keep the old output path.
// Same fake fetch used above: no real source calls.
async function legacyRpc(args) {
  const { default: worker } = await import("../src/index.js");
  const res = await worker.fetch(new Request("https://example.test/mcp", {
    method: "POST",
    headers: { "Content-Type":"application/json", Accept:"application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc:"2.0", id:42, method:"tools/call",
      params:{ name:"hae_vero_ohjeita", arguments:args } }),
  }), {});
  assert.equal(res.status,200);
  return (await res.json()).result;
}
test("legacy MCP search reports a real empty result, not a source error",async()=>{
  fake(payload());
  const r=await legacyRpc({hakusana:"keksitty"});
  assert.notEqual(r.isError,true);
  assert.match(r.content.map(x=>x.text).join(" "),/0 osumaa.*Ei osumia/s);
});
test("legacy MCP search reports malformed or missing provider reply as source error",async()=>{
  for(const [body,status] of [[{},404],["invalid JSON",200],[{Hits:[]},200],[payload([],2,false),200]]) {
    fake(body,status);
    const r=await legacyRpc({hakusana:"keksitty"});
    assert.equal(r.isError,true);
    const text=r.content.map(x=>x.text).join(" ");
    assert.match(text,/haku epäonnistui/i);
    assert.doesNotMatch(text,/0 osumaa|Ei osumia/);
  }
});
test("legacy MCP ordinary types 8/9/10 and previous version preserve output",async()=>{
  for(const [tyyppi,id] of [["paatos",8],["kannanotto",9],["kvl",10]]) {
    fake(payload([{...row(101,false),ContentType:"TEST",ContentTypeLocalized:"TEST"}]));
    const r=await legacyRpc({hakusana:"keksitty",tyyppi,vanhat_versiot:true});
    assert.notEqual(r.isError,true);
    assert.match(r.content.map(x=>x.text).join(" "),/KORVATTU VERSIO.*TEST-ohje/s);
    assert.equal(new URL(wire[0].url).searchParams.get("typeId"),String(id));
  }
});

test("fresh Vero search and guide require a complete HTTP200 without Content-Range",async()=>{
 const url="https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/";
 const opts={evidence:true,rootFilter:114,contentId:101};
 for(const [status,headers] of [[206,{"Content-Range":"bytes 0-199/400"}],[200,{"Content-Range":"bytes 0-199/400"}]]){
  globalThis.fetch=async()=>new Response(JSON.stringify(payload([row()])),{status,headers});
  await assert.rejects(()=>veroSearch(opt),/kokonainen HTTP 200/);
  globalThis.fetch=async()=>new Response(doc(101),{status,headers});
  await assert.rejects(()=>veroGuide(url,opts),/kokonainen HTTP 200/);
 }
 // Non-evidence behavior remains unchanged; source-response hardening above
 // is a strict evidence gate, not a new check on the legacy HTTP reader.
 fake(payload([row()]),206);assert.equal((await veroSearch()).hits.length,1);
 fake(doc(101),206);assert.equal((await veroGuide(url)).title,"TEST");
 fake(doc(101));assert.equal((await veroGuide(url,opts)).evidence.contentId,101);
});
test("strict guide cannot derive metadata from inert HTML or pseudo-tags in attributes",async()=>{
 const x=doc(101),url="https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/", opts={evidence:true,rootFilter:114,contentId:101};
 const wrapDl=w=>x.replace(/<dl>([\s\S]*?)<\/dl>/,(_m,v)=>"<dl>"+w(v)+"</dl>");
 for(const body of [
   wrapDl(v=>"<!--"+v+"-->"),
   wrapDl(v=>"<span data-note='"+v+"'>TEST</span>"),
   wrapDl(v=>"<template>"+v+"</template>"),
   wrapDl(v=>"<noscript>"+v+"</noscript>"),
   x.replace(/<div class="page-version">[\s\S]*?<\/div>/,m=>"<!--"+m+"-->"),
   x.replace(/<article>[\s\S]*?<\/article>/,m=>"<!--"+m+"-->")
 ]){fake(body);await assert.rejects(()=>veroGuide(url,opts));}
 // Non-rendered duplicate text must not invalidate an otherwise
 // unambiguous active metadata value.
 fake(x.replace("</dl>",'<!-- <dt>Diaarinumero</dt><dd>VH/999/00.01.00/2026</dd> --><span data-note="<dt>Diaarinumero</dt><dd>VH/998/00.01.00/2026</dd>">TEST</span></dl>'));
 assert.equal((await veroGuide(url,opts)).evidence.diaari,"VH/101/00.01.00/2026");
});
test("strict version block uses the same active markup for boundary and metadata",async()=>{
 const x=doc(101),url="https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",opts={evidence:true,rootFilter:114,contentId:101};
 // Normal inactive template markup must not change the surrounding version's extent.
 const template='<template><div>TEST</div></div></template>';
 fake(x.replace("</dl>",template+"</dl>"));
 assert.equal((await veroGuide(url,opts)).evidence.diaari,"VH/101/00.01.00/2026");
 // An active duplicate field anywhere in the real version block still fails.
 fake(x.replace("</dl>",template+"<dt>Diaarinumero</dt><dd>VH/999/00.01.00/2026</dd></dl>"));
 await assert.rejects(()=>veroGuide(url,opts));
});
test("strict version block rejects active raw text while keeping unrelated markup inert",async()=>{
 const x=doc(101),url="https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",opts={evidence:true,rootFilter:114,contentId:101};
 for (const tag of ["script","style","textarea","title"]) {
  const block="<"+tag+">TEST</"+tag+">";
  fake(x.replace("</dl>",block+"</dl>"));
  await assert.rejects(()=>veroGuide(url,opts),/versiolohkon rakenne/);
  fake(x.replace("</dl>","<template>"+block+"</template></dl>"));
  assert.equal((await veroGuide(url,opts)).evidence.diaari,"VH/101/00.01.00/2026");
 }
 fake(x.replace("</dl></div>","</dl></div><script>TEST</script>"));
 assert.equal((await veroGuide(url,opts)).evidence.diaari,"VH/101/00.01.00/2026");
});
test("strict guide identity requires an actual pageID tag outside inert content",async()=>{
 const x=doc(101),url="https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",opts={evidence:true,rootFilter:114,contentId:101};
 const tag='<meta content="101" name="pageID">';
 for(const hidden of ["<!--"+tag+"-->","<script>const text='"+tag+"';</script>","<template>"+tag+"</template>","<span data-note='"+tag+"'>test</span>"]){
  fake(x.replace(tag,hidden));await assert.rejects(()=>veroGuide(url,opts));
 }
 // A template or script can contain a different, inactive pageID without
 // introducing a fake second active identity.
 fake(x.replace(tag,tag+'<script>const unused=\'<meta content="999" name="pageID">\';</script>'));
 assert.equal((await veroGuide(url,opts)).evidence.contentId,101);
});

test("manual redirect response cannot become Vero search or guide evidence",async()=>{
 for(const [operation,body] of [[()=>veroSearch(opt),JSON.stringify(payload([row()]))],[()=>veroGuide("https://www.vero.fi/syventavat-vero-ohjeet/TEST/101/",{evidence:true,rootFilter:114,contentId:101}),doc(101)]]){
  for(const status of [301,302,307,308]){
   wire=[];globalThis.fetch=async (url,options)=>{wire.push({url,options});return new Response(body,{status,headers:{Location:"https://example.invalid/fixture"}});};
   await assert.rejects(operation,/uudelleenohjausta/);
   assert.equal(wire.length,1);assert.equal(wire[0].options.redirect,"manual");
  }
 }
});
