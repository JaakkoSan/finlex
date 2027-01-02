import assert from "node:assert/strict";
import {test} from "node:test";
import {observeStatuteListPage,fetchText,API_BASE} from "../src/finlex.js";
const row=(n,modified="2026-03-01T10:00:00+02:00",year=2026)=>({akn_uri:`${API_BASE}/akn/fi/act/statute/${year}/${n}/fin@`,modified,status:"TEST"});
let requests=[];
function fake(body,status=200){requests=[];globalThis.fetch=async (url,options)=>{
 requests.push({url,options});return new Response(typeof body==="string"?body:JSON.stringify(body),{status});
};}
test("number pages preserve exact URI and modified, no page query or date cursor",async()=>{
 fake([row(1),row(2)]);const a=await observeStatuteListPage({year:2026,limit:2});
 assert.deepEqual(a.rows.map(x=>x.number),[1,2]);assert.equal(a.evidence.coverage,"unverified");
 assert.equal(new URL(requests[0].url).searchParams.has("page"),false);
 assert.equal(new URL(requests[0].url).searchParams.get("limit"),"2");
 fake([row(3)]);const b=await observeStatuteListPage({year:2026,limit:2,cursor:a.nextCursor});
 const q=new URL(requests[0].url).searchParams;assert.equal(q.get("lastSeen"),"/akn/fi/act/statute/2026/2/fin@");assert.equal(q.has("lastSeenModified"),false);
 assert.equal(b.nextCursor,null);assert.equal(b.evidence.endOfPageSequenceObserved,true);assert.equal(b.evidence.coverage,"unverified");
});
test("modified equal-time second page uses both raw offset time and URI",async()=>{
 fake([row(99),row(98)]);const a=await observeStatuteListPage({year:2026,sortBy:"modified",limit:2});
 assert.equal(a.rows[0].modifiedUtc,"2026-03-01T08:00:00.000Z");
 fake([row(97),row(96)]);const b=await observeStatuteListPage({year:2026,sortBy:"modified",limit:2,cursor:a.nextCursor});
 const q=new URL(requests[0].url).searchParams;assert.equal(q.get("lastSeen"),"/akn/fi/act/statute/2026/98/fin@");assert.equal(q.get("lastSeenModified"),"2026-03-01T10:00:00+02:00");
 assert.deepEqual(b.rows.map(x=>x.number),[97,96]);assert.equal(b.evidence.coverage,"unverified");
 assert.match(b.evidence.responseTextSha256,/^[a-f0-9]{64}$/);
 fake([row(98),row(97)]);await assert.rejects(()=>observeStatuteListPage({year:2026,sortBy:"modified",limit:2,cursor:a.nextCursor}));
});
test("404, invalid JSON/list/required timestamps, status, foreign scope and repeats fail closed",async()=>{
 for(const [body,status] of [["missing",404],["{",200],[{},200],[[{...row(1),modified:undefined}],200],[[{...row(1),status:undefined}],200],
  [[row(1,"2026-02-31T10:00:00+02:00")],200],[[row(1,"2026-03-01T10:00:00+15:00")],200],[[row(1,undefined,2025)],200],
  [[{...row(1),akn_uri:"https://example.invalid/finlex/avoindata/v1/akn/fi/act/statute/2026/1/fin@"}],200],[[row(1),row(1)],200]]) {
  fake(body,status);await assert.rejects(()=>observeStatuteListPage({year:2026,limit:2}));assert.equal(requests.length,1);
 }
});
test("unsupported dateIssued and wrong cursor scope are not guessed; real empty page not full coverage",async()=>{
 fake([]);await assert.rejects(()=>observeStatuteListPage({year:2026,sortBy:"dateIssued"}));assert.equal(requests.length,0);
 fake([row(1),row(2)]);const a=await observeStatuteListPage({year:2026,limit:2});
 fake([]);await assert.rejects(()=>observeStatuteListPage({year:2025,limit:2,cursor:a.nextCursor}));assert.equal(requests.length,0);
 const b=await observeStatuteListPage({year:2026,limit:2,cursor:a.nextCursor});
 assert.deepEqual(b.rows,[]);assert.equal(b.nextCursor,null);assert.equal(b.evidence.coverage,"unverified");
});
test("fresh mode bypasses legacy cache and redirects, default fetchText behavior unchanged",async()=>{
 let reads=0;globalThis.caches={default:{match:async()=>{reads++;return new Response(JSON.stringify([row(90)]));},put:async()=>{throw Error("unexpected cache write");}}};
 try{fake([row(1)]);const old=JSON.parse(await fetchText(API_BASE+"/test",{accept:"application/json"}));assert.equal(old[0].akn_uri,row(90).akn_uri);
 const fresh=await observeStatuteListPage({year:2026,limit:2});assert.equal(fresh.rows[0].number,1);assert.equal(reads,1);
 assert.equal(requests[0].options.cache,"no-store");assert.equal(requests[0].options.redirect,"manual");}finally{delete globalThis.caches;}
});
test("partial HTTP 206 or Content-Range on 200 is not an end-of-sequence observation",async()=>{
 for(const [status,headers] of [[206,{"Content-Range":"bytes 0-19/120"}],[200,{"Content-Range":"bytes 0-19/120"}]]){
  requests=[];globalThis.fetch=async (url,options)=>{requests.push({url,options});return new Response(JSON.stringify([row(1)]),{status,headers});};
  await assert.rejects(()=>observeStatuteListPage({year:2026,limit:2}),/kokonainen HTTP 200/);assert.equal(requests.length,1);
 }
});
test("raw AKN URI must be canonical, not a normalized alias",async()=>{
 const expected=row(1).akn_uri;
 for(const raw of [expected.replace("/1/","/99/../1/"),expected.replace("/1/","/99/%2e%2e/1/"),expected+"?",expected+"#",
  expected.replace("https://opendata","https://OPENDATA"),expected.replace("/1/","//1/")]){
   fake([{...row(1),akn_uri:raw}]);await assert.rejects(()=>observeStatuteListPage({year:2026,limit:2}));
 }
 fake([row(1)]);assert.equal((await observeStatuteListPage({year:2026,limit:2})).rows[0].akn_uri,expected);
});

test("manual redirect responses cannot become statute list evidence",async()=>{
 for(const status of [301,302,307,308]){
  requests=[];globalThis.fetch=async (url,options)=>{requests.push({url,options});return new Response(JSON.stringify([row(1)]),{status,headers:{Location:"https://example.invalid/fixture"}});};
  await assert.rejects(()=>observeStatuteListPage({year:2026,limit:2}),/uudelleenohjausta/);
  assert.equal(requests.length,1);assert.equal(requests[0].options.redirect,"manual");
 }
});
