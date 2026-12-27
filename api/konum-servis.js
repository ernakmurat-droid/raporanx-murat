// RaporanX authenticated map gateway. Never return the ORS key to the browser.
const crypto = require("node:crypto");
const PROJECT = "raporanx";
const CERT_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const ORS_URL = "https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson";
let certCache = null, certExpires = 0, certFetch = null, lastRefresh = 0;
const counters = new Map();
const LIMITS = { route: { minute: 6, day: 60, allMinute: 35, allDay: 1800 }, imagery:{minute: 5, day: 40, allMinute: 60, allDay: 1000} };
function respond(res,code,data){
  res.statusCode=code;
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  res.setHeader("Vary","Authorization");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.end(JSON.stringify(data));
}
function envKey(name){return String(process.env[name]||"").trim();}
async function certificates(kid){
  const now=Date.now();
  if(certCache&&now<certExpires&&(Object.hasOwn(certCache,kid)||now-lastRefresh<30000))return certCache;
  if(certFetch)return certFetch;
  lastRefresh=now;
  certFetch=(async()=>{
    const response=await fetch(CERT_URL,{cache:"no-store",signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error("auth service");
    const data=await response.json();
    if(!data||typeof data!=="object"||Array.isArray(data))throw Error("auth certificates");
    const maxAge=Number(response.headers.get("cache-control")?.match(/max-age=(\d+)/i)?.[1]||0);
    certCache=data;certExpires=Date.now()+Math.min(maxAge,86400)*1000;
    return data;
  })().finally(()=>{certFetch=null;});
  return certFetch;
}
async function verifiedUid(header){
  const match=typeof header==="string"&&header.length<12000?header.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i):null;
  if(!match)return null;
  const [h,p,s]=match[1].split(".");
  let head,claims;
  try{head=JSON.parse(Buffer.from(h,"base64url"));claims=JSON.parse(Buffer.from(p,"base64url"));}catch{return null;}
  if(!head||!claims||head.alg!=="RS256"||typeof head.kid!=="string"||!head.kid||head.kid.length>128)return null;
  const now=Math.floor(Date.now()/1000);
  if(claims.aud!==PROJECT||claims.iss!=="https://securetoken.google.com/"+PROJECT||
      typeof claims.sub!=="string"||!claims.sub||claims.sub.length>128||
      !Number.isFinite(claims.exp)||claims.exp<=now||
      !Number.isFinite(claims.iat)||claims.iat>now+30||
      !Number.isFinite(claims.auth_time)||claims.auth_time>now+30||
      claims.firebase?.sign_in_provider==="anonymous")return null;
  const certs=await certificates(head.kid);
  if(!Object.hasOwn(certs,head.kid))return null;
  try{return crypto.verify("RSA-SHA256",Buffer.from(h+"."+p),certs[head.kid],Buffer.from(s,"base64url"))?claims.sub:null;}catch{return null;}
}
// Best-effort in-instance abuse guard. The ORS account's own hard quota is the global backstop.
// This is not a distributed quota, and does not meter ArcGIS tile requests.
function takeQuota(kind,uid){
  const now=Date.now(), minute=Math.floor(now/60000), day=Math.floor(now/86400000);
  const limits=LIMITS[kind], keys=[kind+":u:"+uid,kind+":all"];
  if(counters.size>5000){for(const [key,val] of counters)if(val.day!==day)counters.delete(key);}
  if(counters.size>10000&&!counters.has(keys[0]))return false;
  const records=keys.map(key=>{
    const old=counters.get(key)||{};
    return {minute,day,min:old.minute===minute?old.min:0,total:old.day===day?old.total:0};
  });
  if(records[0].min>=limits.minute||records[0].total>=limits.day||records[1].min>=limits.allMinute||records[1].total>=limits.allDay)return false;
  records.forEach((record,i)=>{record.min++;record.total++;counters.set(keys[i],record);});
  return true;
}
function parseRoute(body){
  if(typeof body==="string"){if(body.length>4096)return null;try{body=JSON.parse(body);}catch{return null;}}
  if(!body||typeof body!=="object"||Array.isArray(body)||!Array.isArray(body.coordinates)||body.coordinates.length!==2)return null;
  const c=body.coordinates;
  if(c.some(p=>!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90))return null;
  if(c[0][0]===c[1][0]&&c[0][1]===c[1][1])return null;
  return {coordinates:c,language:"tr",units:"m",instructions:true,instructions_format:"text",preference:"recommended"};
}
module.exports=async function handler(req,res){
  if(req.method!=="GET"&&req.method!=="POST"){res.setHeader("Allow","GET, POST");return respond(res,405,{error:"Yöntem desteklenmiyor."});}
  let uid;
  try{uid=await verifiedUid(req.headers.authorization);}catch{return respond(res,503,{error:"Giriş doğrulama servisi geçici olarak kullanılamıyor."});}
  if(!uid)return respond(res,401,{error:"RaporanX hesabınızla tekrar giriş yapınız."});
  const ors=envKey("RAPORANX_ORS_API_KEY"), imagery=envKey("RAPORANX_ARCGIS_API_KEY");
  if(req.method==="GET"){
    const mode=new URL(req.url,"https://raporanx.invalid").searchParams.get("mode");
    if(mode==="status")return respond(res,200,{route:!!ors,imagery:!!imagery});
    if(mode==="imagery"){
      if(!imagery)return respond(res,503,{error:"Merkezi uydu bağlantısı henüz ayarlanmadı."});
      if(!takeQuota("imagery",uid))return respond(res,429,{error:"Uydu bağlantı sınırına ulaşıldı."});
      // Public, basemap-only, referrer-restricted browser credential; never use a private key here.
      return respond(res,200,{token:imagery});
    }
    return respond(res,400,{error:"Geçersiz işlem."});
  }
  if(!ors)return respond(res,503,{error:"Merkezi güzergâh bağlantısı henüz ayarlanmadı."});
  const data=parseRoute(req.body);
  if(!data)return respond(res,400,{error:"Geçerli iki farklı koordinat seçiniz."});
  if(!takeQuota("route",uid))return respond(res,429,{error:"Güzergâh kullanım sınırına ulaşıldı. Daha sonra deneyin."});
  try{
    const upstream=await fetch(ORS_URL,{method:"POST",headers:{"Authorization":ors,"Content-Type":"application/json","Accept":"application/geo+json, application/json"},body:JSON.stringify(data),signal:AbortSignal.timeout(18000),cache:"no-store"});
    if(!upstream.ok){
      if(upstream.status===429)return respond(res,429,{error:"OpenRouteService kotası doldu. Daha sonra deneyin."});
      if(upstream.status===400||upstream.status===404)return respond(res,400,{error:"Koordinatlar arasında uygun araç yolu bulunamadı."});
      return respond(res,503,{error:"Güzergâh servisi geçici olarak kullanılamıyor."});
    }
    const r=await upstream.json();
    const f=r?.features?.[0], props=f?.properties, geo=f?.geometry;
    if(geo?.type!=="LineString"||!Array.isArray(geo.coordinates)||!Array.isArray(props?.segments)||!Number.isFinite(props?.summary?.distance))return respond(res,502,{error:"Güzergâh verisi alınamadı."});
    // Only the existing route renderer's required data, not upstream headers or metadata.
    return respond(res,200,{features:[{geometry:{type:"LineString",coordinates:geo.coordinates},properties:{
      summary:{distance:props.summary.distance},
      segments:props.segments.map(segment=>({steps:(Array.isArray(segment.steps)?segment.steps:[]).map(step=>({instruction:step.instruction,name:step.name,distance:step.distance,type:step.type}))}))
    }}]});
  }catch{return respond(res,503,{error:"Güzergâh servisi geçici olarak kullanılamıyor."});}
};
