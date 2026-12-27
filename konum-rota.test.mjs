import {test} from "node:test";
import assert from "node:assert/strict";
import {parsePoint,distanceText,routePayload,normalizeRoute,makeDraft,withAttribution,ATTRIBUTION,ORS_URL,requestRoute} from "./konum-rota.mjs";
const fixture={features:[{geometry:{type:"LineString",coordinates:[[31.2,41.1],[31.3,41.2]]},properties:{summary:{distance:1250},segments:[{steps:[{instruction:"Devrek Yolu Caddesi üzerinde ilerleyin",name:"Devrek Yolu Caddesi",distance:1000,type:11},{instruction:"Çayır Sokak'a sağa dönün",name:"Çayır Sokak",distance:250,type:1},{instruction:"Varış noktasına ulaştınız",distance:0,type:10}]}]}}]};
test("point validation",()=>{assert.deepEqual(parsePoint("41.1, 31.2"),{lat:41.1,lng:31.2});for(const p of ["","41","91,31","41,181","NaN,31"])assert.throws(()=>parsePoint(p));});
test("request coordinate order, metric and Turkish",()=>{assert.deepEqual(routePayload({lat:41.1,lng:31.2},{lat:41.2,lng:31.3}).coordinates,[[31.2,41.1],[31.3,41.2]]);assert.equal(routePayload({lat:1,lng:2},{lat:3,lng:4}).language,"tr");});
test("GeoJSON mapped to Leaflet; road data preserved",()=>{const r=normalizeRoute(fixture);assert.deepEqual(r.path,[[41.1,31.2],[41.2,31.3]]);assert.equal(r.legs[0].steps.length,3);const d=makeDraft("Belediye",r);assert.match(d.text,/Belediye/);assert.match(d.text,/Devrek Yolu Caddesi/);assert.match(d.text,/sağa dönülerek/);assert.match(d.text,/250 m/);assert.match(d.text,/1,25 km/);assert.equal(d.steps.length,2);assert.match(d.text,/yakın çevresine/);assert.doesNotMatch(d.text,/sırasıyla şöyledir/);assert.ok(d.text.endsWith(ATTRIBUTION));});
test("missing or invalid route rejected",()=>{assert.throws(()=>normalizeRoute({features:[]}));assert.throws(()=>normalizeRoute({features:[{geometry:{type:"LineString",coordinates:[[999,1],[2,3]]},properties:{summary:{distance:1},segments:[{}]}}]}));assert.throws(()=>makeDraft("",{distanceMeters:100,legs:[{steps:[{distanceMeters:100}]}]}));});
test("metric units and attribution idempotence",()=>{assert.equal(distanceText(340),"340 m");assert.equal(distanceText(1250),"1,25 km");assert.equal(withAttribution(withAttribution("Metin")),withAttribution("Metin"));});
test("request sends only coordinates, not names or report data; header contains key",async()=>{const result=await requestRoute("unit-test-token",{lat:41.1,lng:31.2},{lat:41.2,lng:31.3},undefined,async(url,options)=>{assert.equal(url,ORS_URL);assert.equal(options.headers.Authorization,"unit-test-token");assert.equal(options.method,"POST");assert.deepEqual(Object.keys(JSON.parse(options.body)).sort(),["coordinates","instructions","instructions_format","language","preference","units"]);assert(!url.includes("unit-test-token"));return {ok:true,json:async()=>fixture};});assert.equal(result.distanceMeters,1250);});
test("quota, access denied and missing key fail safely",async()=>{const fake=status=>async()=>({ok:false,status});const a={lat:41,lng:31},b={lat:42,lng:32};await assert.rejects(requestRoute("key",a,b,undefined,fake(429)),/kotası/);await assert.rejects(requestRoute("key",a,b,undefined,fake(403)),/erişim/);await assert.rejects(requestRoute("",a,b,undefined,()=>{throw Error("must not call");}),/anahtarı/);});

import {sessionToken,imageryTileURL} from "./konum-rota.mjs";
test("session key isolated by user and provider, opt-in and removable",()=>{
 const entries=new Map; const storage={getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
 sessionToken(storage,"u1","ors","token");assert.equal(sessionToken(storage,"u1","ors"),"token");
 assert.equal(sessionToken(storage,"u2","ors"),"");assert.equal(sessionToken(storage,"u1","imagery"),"");
 sessionToken(storage,"u1","ors","");assert.equal(sessionToken(storage,"u1","ors"),"");
});
test("satellite endpoint accepts only ArcGIS URL and encodes key",()=>{
 assert.match(imageryTileURL("test token"),/^https:\/\/ibasemaps-api\.arcgis\.com\/.*\?token=test%20token$/);
 assert.throws(()=>imageryTileURL(" "));
});
import {applyPointPick} from "./konum-rota.mjs";
test("A and B lock independently and incidental clicks do not move points",()=>{
 const a=applyPointPick("origin",41.1,31.2,"","");
 assert.equal(a.origin,"41.100000, 31.200000");assert.equal(a.destination,"");assert.equal(a.next,null);
 assert.equal(applyPointPick(a.next,41.5,31.9,a.origin,a.destination),null);
 const b=applyPointPick("destination",41.2,31.3,a.origin,a.destination);
 assert.equal(b.origin,a.origin);assert.equal(b.destination,"41.200000, 31.300000");assert.equal(b.next,null);
 const moveA=applyPointPick("origin",41.3,31.4,b.origin,b.destination);
 assert.equal(moveA.destination,b.destination);assert.equal(moveA.origin,"41.300000, 31.400000");
 const moveB=applyPointPick("destination",41.4,31.5,moveA.origin,moveA.destination);
 assert.equal(moveB.origin,moveA.origin);assert.equal(moveB.destination,"41.400000, 31.500000");
});
test("valuation narrative groups same road, preserves detour, and separates raw instructions",()=>{
 const route={distanceMeters:3660,legs:[{steps:[
  {name:"Devrek Yolu Caddesi, D010",instructions:"Devrek Yolu Caddesi, D010 üzerinde batı tarafına doğru ilerleyin",distanceMeters:704,type:11},
  {name:"Devrek Yolu Caddesi, D010",instructions:"Döner kavşağa girin",distanceMeters:207,type:7},
  {name:"Devrek Yolu Caddesi, D010",instructions:"Düz şekilde kalın",distanceMeters:1500,type:6},
  {name:"Devrek Yolu Caddesi, D010",instructions:"Düz şekilde kalın",distanceMeters:850,type:6},
  {name:"-",instructions:"Sağa dönün",distanceMeters:80,type:1},
  {name:"Solak Sokak",instructions:"Sola dönün",distanceMeters:215,type:0},
  {name:"Çayır Sokak",instructions:"Sola dönün",distanceMeters:90,type:0},
  {instructions:"Varış noktasına ulaştınız",distanceMeters:0,type:10}
 ]}]};
 const d=makeDraft("Belediye binası",route);
 assert.match(d.text,/batı istikametinde yaklaşık 704 m/);
 assert.match(d.text,/dönel kavşaktan geçilerek/);
 assert.match(d.text,/yaklaşık 2,35 km/);
 assert.match(d.text,/sağa dönülerek yol boyunca/);
 assert.match(d.text,/Solak Sokak/);
 assert.match(d.text,/Çayır Sokak/);
 assert.match(d.text,/3,66 km/);
 assert.equal(d.steps.length,7);
 assert.doesNotMatch(d.text,/düz şekilde kalın|sırasıyla şöyledir|üzerinde -/i);
});
