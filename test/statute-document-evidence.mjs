import assert from "node:assert/strict";
import {test} from "node:test";
import {observeOriginalStatute,parseStatute,metadata} from "../src/statute.js";
const y=2026,n=987,P="/akn/fi/act/statute/"+y+"/"+n,E=P+"/fin@",eli="http://data.finlex.fi/eli/sd/"+y+"/"+n+"/alkup";
const a=(name,attr,val)=>"<"+name+" "+attr+'="'+val+'"/>';
const date=(name,val)=>'<FRBRdate name="'+name+'" date="'+val+'"/>';
const alias=val=>'<FRBRalias name="eli" value="'+val+'"/>';
const body=()=>`<akomaNtoso xmlns="http://docs.oasis-open.org/legaldocml/ns/akn/3.0" xmlns:finlex="http://data.finlex.fi/schema/finlex"><act contains="originalVersion" name="main">
<meta><identification><FRBRWork>${a("FRBRthis","value",P+"/!main")}${a("FRBRuri","value",P)}${alias(eli)}${date("dateIssued","2026-10-09")}${date("datePublished","2026-10-12")}${a("FRBRcountry","value","fi")}${a("FRBRsubtype","value","statute")}${a("FRBRnumber","value",n)}${a("FRBRprescriptive","value","true")}${a("FRBRauthoritative","value","true")}</FRBRWork><FRBRExpression>${a("FRBRthis","value",E+"/!main")}${a("FRBRuri","value",E)}${alias(eli+"/fin")}${date("dateIssued","2026-10-09")}${date("datePublished","2026-10-12")}${a("FRBRlanguage","language","fin")}</FRBRExpression><FRBRManifestation>${a("FRBRthis","value",E+"/!main.xml")}${a("FRBRuri","value",E+".akn")}${alias(eli+"/fin/xml")}${date("dateProduced","2026-10-12")}${date("datePublished","2026-10-12")}${a("FRBRformat","value","xml")}</FRBRManifestation></identification><proprietary><finlex:typeStatute refersTo="#act"/><finlex:categoryStatute refersTo="#amending-statute"/></proprietary></meta>
<preface><p><docTitle>TEST</docTitle><docNumber>987/2026</docNumber></p></preface><body><hcontainer eId="test-dates"><content><p>Tämä testiteksti tulee voimaan 13 päivänä lokakuuta 2026.</p><p>Testiä sovelletaan ensimmäisen kerran vuodelta 2026.</p></content></hcontainer></body>
</act></akomaNtoso>`;
let calls=[];
function fake(xml,status=200,headers={}){calls=[];globalThis.fetch=async (url,options)=>{calls.push({url,options});return new Response(xml,{status,headers});};}
test("exact identity, publication/issue and hash, no inferred effect/applicable year",async()=>{
 fake(body());const g=await observeOriginalStatute({year:y,number:n}),e=g.evidence;
 assert.equal(e.workURI,P);assert.equal(e.expressionURI,E);assert.equal(e.dateIssued,"2026-10-09");assert.equal(e.datePublished,"2026-10-12");
 assert.equal(e.sourceStatus.structuredEntryIntoForce,null);assert.equal(e.sourceStatus.isInForce,null);assert.equal(e.sourceStatus.listStatus,null);assert.equal(e.coverage,"unverified");assert.equal(e.reviewNeeded,true);
 assert.match(e.responseTextSha256,/^[a-f0-9]{64}$/);assert.deepEqual(g.dateReviewCandidates.map(x=>[x.labels,x.anchor]),[[["entry_phrase"],"test-dates"],[["first_application_phrase"],"test-dates"]]);
 assert.equal(calls.length,1);assert.equal(calls[0].options.redirect,"manual");assert.equal(calls[0].options.cache,"no-store");
 assert.equal(metadata(parseStatute(body())).dateIssued,"2026-10-09");assert.equal(metadata(parseStatute(body())).dateEntryIntoForce,null);
});
test("wrong FRBR identity, duplicate dates/attributes, and inconsistent metadata are rejected",async()=>{
 for(const bad of [
 body().replace(P+"/!main",P+"/OTHER"),
 body().replace(date("dateIssued","2026-10-09"),date("dateIssued","2026-10-09")+date("dateIssued","2026-10-10")),
 body().replace('contains="originalVersion"','contains="latest" contains="originalVersion"'),
 body().replace('value="true"','value="false"'),
 body().replace("2026-10-12","2026-02-31")
 ]){fake(bad);await assert.rejects(()=>observeOriginalStatute({year:y,number:n}));}
});
test("partial/404, malformed/truncated XML, or unauthorized content shape cannot be evidence",async()=>{
 for(const [text,status,h] of [[body(),206,{}],[body(),200,{"Content-Range":"bytes 0-5/10"}],["",404,{}],
 [body().replace("</body>",""),200,{}],[body().replace("</akomaNtoso>",""),200,{}],[body().replace("</act>","<!-- </act>"),200,{}]]) {
  fake(text,status,h);await assert.rejects(()=>observeOriginalStatute({year:y,number:n}));assert.equal(calls.length,1);
 }
});
test("evidence denies decoy namespace binding while unchanged legacy parser remains lenient",async()=>{
 for(const bad of [
  body().replace("<act contains",'<act xmlns="urn:decoy" contains'),
  body().replace("<identification>",'<identification xmlns="urn:decoy">'),
  body().replace('xmlns:finlex="http://data.finlex.fi/schema/finlex"','xmlns:finlex="urn:decoy"'),
 ]){fake(bad);await assert.rejects(()=>observeOriginalStatute({year:y,number:n}),/nimiavaruu/);assert(metadata(parseStatute(bad)));}
});

test("optional version element must have a nonblank value when present",async()=>{
 const doc=body();
 fake(doc);assert.equal((await observeOriginalStatute({year:y,number:n})).evidence.versionNumber,null);
 fake(doc.replace("</FRBRExpression>",'<FRBRversionNumber value="2"/></FRBRExpression>'));
 assert.equal((await observeOriginalStatute({year:y,number:n})).evidence.versionNumber,"2");
 for(const field of ['<FRBRversionNumber/>','<FRBRversionNumber value=""/>','<FRBRversionNumber value="   "/>']){
  fake(doc.replace("</FRBRExpression>",field+'</FRBRExpression>'));
  await assert.rejects(()=>observeOriginalStatute({year:y,number:n}),/versiotieto/);
 }
});
test("manual redirect responses never become original statute evidence",async()=>{
 for(const status of [301,302,307,308]){
  fake(body(),status,{Location:"https://example.invalid/fixture"});
  await assert.rejects(()=>observeOriginalStatute({year:y,number:n}),/HTTP 200/);
  assert.equal(calls.length,1);assert.equal(calls[0].options.redirect,"manual");
 }
});
