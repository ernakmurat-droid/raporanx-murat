import {test} from "node:test";
import assert from "node:assert/strict";
import {parsePoint,distanceText,makeDraft} from "./konum-rota.mjs";
test("coordinate validation",()=>{
 assert.deepEqual(parsePoint("41.15, 31.44"),{lat:41.15,lng:31.44});
 for(const p of ["","41","91,31","41,181","NaN,31"]) assert.throws(()=>parsePoint(p));
});
test("Turkish metric units",()=>{
 assert.equal(distanceText(340),"340 m");
 assert.equal(distanceText(1250),"1,25 km");
 assert.throws(()=>distanceText(undefined));
});
test("grounded draft preserves road, distances, turns and no side claim",()=>{
 const r=makeDraft("Belediye binası",{distanceMeters:1250,legs:[{steps:[{instructions:"Devrek Yolu Caddesi üzerinde ilerleyin",distanceMeters:1000},{instructions:"Çayır Sokak'a sağa dönün",distanceMeters:250}]}]});
 assert.match(r.text,/Belediye binası/);assert.match(r.text,/Devrek Yolu Caddesi/);assert.match(r.text,/sağa dönülür/);assert.match(r.text,/250 m/);assert.match(r.text,/1,25 km/);assert.match(r.text,/yakınına/);assert.equal(r.steps.length,2);
});
test("route with missing steps is rejected rather than invented",()=>{
 assert.throws(()=>makeDraft("",{distanceMeters:100,legs:[]}));
 assert.throws(()=>makeDraft("",{distanceMeters:100,legs:[{steps:[{distanceMeters:100}]}]}));
});
