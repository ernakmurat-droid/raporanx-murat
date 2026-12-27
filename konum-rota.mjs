// RaporanX: centralized authenticated map services; optional personal connections are per-tab only.
export const ORS_URL = "https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson";
export const ATTRIBUTION = "Güzergâh kaynağı: © openrouteservice by HeiGIT | Data © OpenStreetMap contributors (https://www.openstreetmap.org/copyright), CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/); rapor için düzenlenmiştir.";
export function parsePoint(value) {
  const match = String(value).trim().match(/^(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) throw new Error("Koordinatı enlem, boylam biçiminde giriniz.");
  const [lat, lng] = match.slice(1).map(Number);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error("Koordinat aralığı geçersiz.");
  return {lat, lng};
}
export function distanceText(meters) {
  if (!Number.isFinite(meters) || meters < 0) throw new Error("Mesafe bilgisi eksik.");
  return meters >= 1000
    ? (meters / 1000).toLocaleString("tr-TR", {maximumFractionDigits: 2}) + " km"
    : Math.round(meters).toLocaleString("tr-TR") + " m";
}
function plain(value) {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
function passive(value) {
  return plain(value).replace(/[.!?]+$/, "")
    .replace(/\bilerleyin(?:iz)?$/i, "ilerlenir")
    .replace(/\bdevam edin(?:iz)?$/i, "devam edilir")
    .replace(/\bdönün(?:üz)?$/i, "dönülür")
    .replace(/\bgirin(?:iz)?$/i, "girilir")
    .replace(/\bçıkın(?:ız)?$/i, "çıkılır");
}

export function routePayload(origin, destination) {
  // GeoJSON uses longitude, latitude; the displayed coordinate fields use the opposite order.
  return {coordinates:[[origin.lng,origin.lat],[destination.lng,destination.lat]],language:"tr",units:"m",instructions:true,instructions_format:"text",preference:"recommended"};
}
export function normalizeRoute(response) {
  const feature = response?.features?.[0];
  const properties = feature?.properties;
  const coordinates = feature?.geometry?.coordinates;
  const segments = properties?.segments;
  const distanceMeters = properties?.summary?.distance;
  if (!Array.isArray(segments) || !segments.length || !Number.isFinite(distanceMeters) || distanceMeters <= 0 ||
      feature?.geometry?.type !== "LineString" || !Array.isArray(coordinates) || coordinates.length < 2 ||
      coordinates.some(p => !Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90)) {
    throw new Error("Servis geçerli bir güzergâh döndürmedi.");
  }
  return {distanceMeters, path:coordinates.map(p=>[p[1],p[0]]),
    legs:segments.map(segment=>({steps:(Array.isArray(segment.steps)?segment.steps:[]).map(step=>({
      instructions:step.instruction,name:step.name,distanceMeters:step.distance,type:step.type
    }))}))};
}
export function withAttribution(text) {
  const clean=String(text||"").trim();
  return clean.endsWith(ATTRIBUTION) ? clean : clean + "\n\n" + ATTRIBUTION;
}
// Use structured road names and maneuver types for the valuation narrative.
// Keep the original instructions separate for route verification.
function roadName(value) {
  const name=plain(value);
  return /^(?:[-–—]+|unknown|unnamed|isimsiz|adsız)$/i.test(name) ? "" : name;
}
function roadGroups(steps) {
  const groups=[];
  for (const step of steps) {
    const road=roadName(step.name);
    const last=groups[groups.length-1];
    // Merge successive stretches of the same named road, not turns, U-turns or roundabouts.
    if (road && last && road.toLocaleLowerCase("tr-TR")===last.road.toLocaleLowerCase("tr-TR")
        && [6,12,13].includes(step.type) && ![7,8,9].includes(last.type)) {
      last.meters+=step.distanceMeters;
    } else {
      groups.push({road,meters:step.distanceMeters,type:step.type,instruction:step.instructions});
    }
  }
  return groups;
}
function reportStretch(group) {
  const road=group.road ? group.road+" üzerinde" : "yol boyunca";
  const distance=group.meters>0 ? "yaklaşık "+distanceText(group.meters)+" " : "";
  const movement=({0:"sola dönülerek ",1:"sağa dönülerek ",2:"keskin bir sola dönüş yapılarak ",
    3:"keskin bir sağa dönüş yapılarak ",4:"hafif sola dönülerek ",5:"hafif sağa dönülerek ",
    7:"dönel kavşaktan geçilerek ",8:"kavşaktan çıkılarak ",9:"geri dönülerek ",
    12:"sol yöndeki yol izlenerek ",13:"sağ yöndeki yol izlenerek "})[group.type]||"";
  // Only add a cardinal direction if the service explicitly supplied one at departure.
  const direction=group.type===11 ? plain(group.instruction).match(/(kuzeydoğu|kuzeybatı|güneydoğu|güneybatı|kuzey|güney|doğu|batı) (?:tarafına|yönüne|istikametine) doğru/i)?.[1] : "";
  return movement+road+" "+(direction ? direction.toLocaleLowerCase("tr-TR")+" istikametinde " : "")+distance.trimEnd();
}
export function makeDraft(name, route) {
  const all = (route.legs || []).flatMap(leg => leg.steps || []);
  if (!all.length || !Number.isFinite(route.distanceMeters) || route.distanceMeters <= 0) {
    throw new Error("Geçerli bir araç güzergâhı bulunamadı.");
  }
  const steps = [], stretches=[];
  for (const step of all) {
    const instruction = passive(step.instructions);
    const meters = step.distanceMeters;
    if (!instruction || !Number.isFinite(meters) || meters < 0) {
      throw new Error("Güzergâh adımlarında eksik bilgi var. Ulaşım tarifini elle giriniz.");
    }
    // Arrival is only at the snapped road point, not proof of the property entrance.
    if (step.type===10 && meters===0) continue;
    steps.push(instruction + (meters > 0 ? " (yaklaşık " + distanceText(meters) + ")" : ""));
    stretches.push(step);
  }
  if (!steps.length) throw new Error("Güzergâh adımları bulunamadı.");
  const groups=roadGroups(stretches);
  const reference=plain(name).replace(/[.!?]+$/,"") || "işaretlenen başlangıç noktası";
  const sentences=[];
  // Limit each sentence to two meaningful road stretches; avoid a navigation-style list.
  for(let i=0;i<groups.length;i+=2){
    const prefix=i===0 ? "Başlangıç noktasından " : "Devamında ";
    const pair=groups.slice(i,i+2);
    const first=reportStretch(pair[0]).trim();
    const end=i+pair.length===groups.length;
    const closing=end ? " ilerlenerek taşınmazın yakın çevresine ulaşılmaktadır." : " ilerlenmektedir.";
    sentences.push(prefix+first+(pair.length===2?" ilerlenmekte, ardından "+reportStretch(pair[1]).trim():"")+closing);
  }
  const narrative="Değerleme konusu taşınmaza ulaşımda "+reference+" referans alınmaktadır. "+
    sentences.join(" ")+" "+
    "Toplam araç yolu mesafesi yaklaşık "+distanceText(route.distanceMeters)+" olarak hesaplanmıştır.";
  return {steps,text:withAttribution(narrative)};
}
export async function requestRoute(key, origin, destination, signal, fetcher=fetch) {
  if (!key.trim()) throw new Error("OpenRouteService API anahtarı giriniz.");
  const response = await fetcher(ORS_URL,{method:"POST",headers:{"Authorization":key.trim(),"Content-Type":"application/json","Accept":"application/geo+json, application/json"},body:JSON.stringify(routePayload(origin,destination)),signal,cache:"no-store"});
  if (!response.ok) {
    if (response.status===401 || response.status===403) throw new Error("API anahtarını ve erişim yetkisini kontrol edin.");
    if (response.status===429) throw new Error("Servis kotası doldu. Daha sonra deneyin.");
    if (response.status===400 || response.status===404) throw new Error("Koordinatlar arasında uygun araç yolu bulunamadı.");
    throw new Error("Servis geçici olarak kullanılamıyor.");
  }
  return normalizeRoute(await response.json());
}
export const CENTRAL_URL="/api/konum-servis";
async function centralFetch(token, mode, options={}, fetcher=fetch){
  if(!token)throw Error("RaporanX hesabınızla tekrar giriş yapınız.");
  const response=await fetcher(CENTRAL_URL+(mode?"?mode="+mode:""),{
    ...options,cache:"no-store",headers:{Authorization:"Bearer "+token,...options.headers}
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(typeof data.error==="string"?data.error:"Merkezi harita servisi geçici olarak kullanılamıyor.");
  return data;
}
export async function centralStatus(token,fetcher=fetch){
  const data=await centralFetch(token,"status",{signal:AbortSignal.timeout(10000)},fetcher);
  return {route:data.route===true,imagery:data.imagery===true};
}
export async function centralRoute(token,origin,destination,signal,fetcher=fetch){
  const result=await centralFetch(token,"",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({coordinates:[[origin.lng,origin.lat],[destination.lng,destination.lat]]}),signal},fetcher);
  return normalizeRoute(result);
}
export async function centralImagery(token,fetcher=fetch){
  const data=await centralFetch(token,"imagery",{signal:AbortSignal.timeout(15000)},fetcher);
  if(typeof data.token!=="string"||!data.token.trim())throw Error("Merkezi uydu bağlantısı kullanılamıyor.");
  return data.token;
}
// Per-user, per-tab opt-in. No permanent browser storage.
export function sessionToken(storage,uid,kind,value) {
  if(!uid)return "";
  const name="raporanx.route.session."+uid+"."+kind;
  try {
    if(value===undefined)return storage.getItem(name)||"";
    if(value)storage.setItem(name,value);else storage.removeItem(name);
  }catch{}
  return "";
}
export const IMAGERY_URL="https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer";
export function imageryTileURL(token) {
  if(!token.trim())throw new Error("Uydu için ArcGIS anahtarı gerekli.");
  return IMAGERY_URL+"/tile/{z}/{y}/{x}?token="+encodeURIComponent(token.trim());
}
function htmlEscape(value){return String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
// A map click commits at most one explicitly armed point, then disarms selection.
export function applyPointPick(which, lat, lng, currentOrigin, currentDestination) {
  if(which!=="origin"&&which!=="destination")return null;
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return null;
  const value=lat.toFixed(6)+", "+lng.toFixed(6);
  return {origin:which==="origin"?value:currentOrigin,destination:which==="destination"?value:currentDestination,next:null};
}
function init() {
  const $=id=>document.getElementById(id);
  const dialog=$("rotaDialog");
  if(!dialog)return;
  const open=$("rotaAc"), calculate=$("rotaCalculate"), load=$("rotaMapLoad"), key=$("rotaKey"), consent=$("rotaConsent");
  const origin=$("rotaOrigin"), destination=$("rotaDestination"), result=$("rotaResult");
  const status=$("rotaStatus"), draft=$("rotaDraft"), verified=$("rotaVerified"), apply=$("rotaApply");
  let map, marks=[null,null], line, pick=null, revision=0, mapLoading, controller=null;
  let streetLayer,satelliteLayer,satelliteRequest=0;
  const satKey=$("rotaSatelliteKey"), remember=$("rotaRemember"), satRemember=$("rotaSatelliteRemember");
  const uid=()=>window.firebase?.auth()?.currentUser?.uid||"";
  const authToken=async()=>{const user=window.firebase?.auth()?.currentUser;if(!user)throw Error("RaporanX hesabınızla tekrar giriş yapınız.");return user.getIdToken();};
  let availability={route:false,imagery:false}, availabilityPromise=null, availabilitySeq=0;
  function showAvailability(){
    $("rotaKeySettings").hidden=availability.route;
    $("rotaSatelliteSettings").hidden=availability.imagery;
    $("rotaServiceStatus").textContent="Güzergâh: "+(availability.route?"RaporanX bağlantısı hazır":"Merkezi bağlantı henüz ayarlanmadı")+" · Uydu: "+(availability.imagery?"RaporanX bağlantısı hazır":"Merkezi bağlantı henüz ayarlanmadı");
  }
  function checkAvailability(){
    const seq=++availabilitySeq;
    availability={route:false,imagery:false};
    $("rotaKeySettings").hidden=true;$("rotaSatelliteSettings").hidden=true;
    $("rotaServiceStatus").textContent="RaporanX harita bağlantıları kontrol ediliyor…";
    const pending=(async()=>{
      try{
        const data=await centralStatus(await authToken());
        if(seq!==availabilitySeq||!dialog.open)return;
        availability=data;showAvailability();
      }catch{
        if(seq!==availabilitySeq||!dialog.open)return;
        showAvailability();$("rotaServiceStatus").textContent="Merkezi bağlantı kontrol edilemedi. Manuel tarif kullanılabilir.";
      }
    })();
    availabilityPromise=pending;
    pending.finally(()=>{if(availabilityPromise===pending)availabilityPromise=null;});
  }
  function tabToken(kind,value){
    try{return sessionToken(window.sessionStorage,uid(),kind,value);}catch{return "";}
  }
  function restore(input,check,kind){
    input.value=tabToken(kind);
    check.checked=Boolean(input.value);
  }
  function rememberToken(input,check,kind){
    tabToken(kind,check.checked?input.value.trim():"");
  }
  function street(){
    satelliteRequest++;
    if(satelliteLayer){satelliteLayer.remove();satelliteLayer=null;}
    if(map&&streetLayer&&!map.hasLayer(streetLayer))streetLayer.addTo(map);
    $("rotaStreet").setAttribute("aria-pressed","true");
    $("rotaSatellite").setAttribute("aria-pressed","false");
  }
  async function satellite(){
    if(locked())return;
    if(!map){msg("Önce haritayı açın.");return;}
    const seq=++satelliteRequest;
    msg("Uydu görüntüsü yükleniyor…");
    try{
      if(availabilityPromise)await availabilityPromise;
      if(seq!==satelliteRequest||!dialog.open||locked())return;
      let token=satKey.value.trim();
      if(availability.imagery)token=await centralImagery(await authToken());
      if(!token){msg("Merkezi uydu bağlantısı henüz hazır değil. Normal harita kullanılabilir.");return;}
      if(seq!==satelliteRequest||!dialog.open||locked())return;
      const response=await fetch(IMAGERY_URL+"?"+new URLSearchParams({f:"json",token}),{cache:"no-store",signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw Error("Uydu servisine erişilemedi.");
      const metadata=await response.json();
      if(metadata.error||!metadata.copyrightText)throw Error("Uydu erişim anahtarını ve izinlerini kontrol edin.");
      if(seq!==satelliteRequest||!dialog.open||locked())return;
      if(satelliteLayer)satelliteLayer.remove();
      satelliteLayer=L.tileLayer(imageryTileURL(token),{maxZoom:19,attribution:'<a href="https://www.esri.com/">Powered by Esri</a> · '+htmlEscape(metadata.copyrightText)});
      let errors=0; satelliteLayer.on("tileerror",()=>{if(++errors>=3&&seq===satelliteRequest){street();msg("Uydu görüntüsü açılamadı. Normal haritaya dönüldü.");}});
      streetLayer.remove();satelliteLayer.addTo(map);
      $("rotaStreet").setAttribute("aria-pressed","false");
      $("rotaSatellite").setAttribute("aria-pressed","true");
      if(!availability.imagery)rememberToken(satKey,satRemember,"imagery");
      msg("Uydu görünümü açıldı. Noktalar ve güzergâh korunur.");
    }catch{if(seq===satelliteRequest){street();msg("Uydu görüntüsü açılamadı. Servis ayarları veya kullanım sınırı kontrol edilmeli; normal harita kullanılabilir.");}}
  }
  const msg=value=>status.textContent=value;
  const locked=()=>open.disabled || $("ulasimTarifi").disabled;
  function clearResult(){
    revision++;
    controller?.abort();
    controller=null;
    calculate.disabled=false;
    result.hidden=true;
    draft.value="";
    verified.checked=false;
    apply.disabled=true;
    if(line){line.remove();line=null;}
  }
  function select(which){
    pick=which;
    $("rotaPickOrigin").setAttribute("aria-pressed",String(which==="origin"));
    $("rotaPickDestination").setAttribute("aria-pressed",String(which==="destination"));
    $("rotaPickStatus").textContent=which==="origin"?"A · Başlangıç için haritada bir kez tıklayın.":which==="destination"?"B · Taşınmaz için haritada bir kez tıklayın.":"Haritada gezinme modu. Noktalar sabit; değiştirmek için A veya B seçin.";
    if(map)map.getContainer().classList.toggle("rota-picking",Boolean(which));
  }
  function updateMarks(fit=false){
    const points=[];
    [origin,destination].forEach((input,i)=>{
      let p;
      try{p=parsePoint(input.value);}catch{}
      const button=$(i?"rotaPickDestination":"rotaPickOrigin");
      button.textContent=(i?"B · Taşınmaz":"A · Başlangıç")+(p?" ✓ Değiştir":" seç");
      if(!map)return;
      if(!p){if(marks[i])marks[i].remove();marks[i]=null;return;}
      const pair=[p.lat,p.lng];points.push(pair);
      if(marks[i]){const pos=marks[i].getLatLng();if(pos.lat!==p.lat||pos.lng!==p.lng)marks[i].setLatLng(pair);}
      else {
        const icon=L.divIcon({className:i?"rota-pin rota-pin-b":"rota-pin rota-pin-a",html:i?"B":"A",iconSize:[32,32],iconAnchor:[16,16]});
        marks[i]=L.marker(pair,{icon,title:i?"Taşınmaz (B)":"Başlangıç (A)",draggable:false,bubblingMouseEvents:false}).addTo(map);
      }
    });
    if(!map)return;
    if(fit&&points.length===2)map.fitBounds(points,{padding:[35,35],maxZoom:17});
    else if(fit&&points.length===1)map.setView(points[0],16);
  }
  function onPointChanged(){
    clearResult();updateMarks();
    msg("Noktalar değişti. Yeni güzergâhı hesaplayabilirsiniz.");
  }
  function assets(){
    if(window.L?.map)return Promise.resolve();
    if(mapLoading)return mapLoading;
    mapLoading=new Promise((resolve,reject)=>{
      const css=document.createElement("link");
      css.rel="stylesheet";css.href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      css.integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";css.crossOrigin="anonymous";
      const script=document.createElement("script");
      script.src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";script.crossOrigin="anonymous";
      let cssReady=false, jsReady=false, settled=false;
      const timer=setTimeout(fail,15000);
      function fail(){if(settled)return;settled=true;clearTimeout(timer);css.remove();script.remove();reject(new Error("Harita yüklenemedi."));}
      function finish(){if(!settled&&cssReady&&jsReady){settled=true;clearTimeout(timer);resolve();}}
      css.onload=()=>{cssReady=true;finish();};script.onload=()=>{jsReady=true;finish();};css.onerror=script.onerror=fail;
      document.head.append(css,script);
    }).catch(e=>{mapLoading=null;throw e;});
    return mapLoading;
  }
  async function startMap(){
    if(locked())return;
    if(map){map.invalidateSize();updateMarks(true);return;}
    load.disabled=true;
    try{
      await assets();
      if(!dialog.open||locked())return;
      $("rotaMap").hidden=false;
      map=L.map($("rotaMap")).setView([39,35],6);
      const tileUrl=window.RAPORANX_OSM_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
      streetLayer=L.tileLayer(tileUrl,{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}).addTo(map);
      map.on("click",event=>{
        if(locked())return;
        const chosen=pick;
        const next=applyPointPick(chosen,event.latlng.lat,event.latlng.lng,origin.value,destination.value);
        if(!next)return;
        if(chosen==="origin")origin.value=next.origin;else destination.value=next.destination;
        select(next.next);
        onPointChanged();
        $("rotaPickStatus").textContent=chosen==="origin"?"A sabitlendi. Haritada gezinin, sonra B düğmesine basıp taşınmazı seçin.":"B sabitlendi. Güzergâhı hesaplayın veya A/B düğmesine basarak ilgili noktayı değiştirin.";
      });
      updateMarks(true);select(pick);
      msg("A ve B düğmelerini ayrı ayrı kullanarak noktaları seçin, ardından güzergâhı hesaplayın.");
    }catch{
      $("rotaMap").hidden=true;
      msg("Harita açılamadı. Koordinatları elle girerek hesaplayabilir veya mevcut manuel tarif alanını kullanabilirsiniz.");
    }finally{load.disabled=false;}
  }
  async function compute(){
    if(controller||locked())return;
    if(availabilityPromise)await availabilityPromise;
    if(controller||locked()||!dialog.open)return;
    let a,b;
    try{
      a=parsePoint(origin.value);b=parsePoint(destination.value);
      if(a.lat===b.lat&&a.lng===b.lng)throw new Error("Başlangıç ve taşınmaz noktaları farklı olmalıdır.");
      if(!availability.route&&!key.value.trim())throw new Error("Merkezi güzergâh bağlantısı henüz hazır değil; manuel tarif kullanılabilir.");
      if(!consent.checked)throw new Error("Koordinat paylaşım onayı gereklidir.");
    }catch(error){msg(error.message);return;}
    select(null);clearResult();
    const current=revision;
    const requestController=new AbortController();
    controller=requestController;calculate.disabled=true;
    const timer=setTimeout(()=>requestController.abort(),25000);
    msg("Araç güzergâhı hesaplanıyor…");
    try{
      const route=availability.route
        ? await centralRoute(await authToken(),a,b,requestController.signal)
        : await requestRoute(key.value,a,b,requestController.signal);
      if(!availability.route)rememberToken(key,remember,"ors");
      if(revision!==current||!dialog.open||locked())return;
      const data=makeDraft($("rotaName").value,route);
      if(map){
        line=L.polyline(route.path,{color:"#1a56db",weight:5}).addTo(map);
        map.fitBounds(line.getBounds(),{padding:[35,35],maxZoom:18});
      }
      $("rotaDistance").textContent="Toplam yol mesafesi: "+distanceText(route.distanceMeters)+" · Kaynak: OpenRouteService";
      $("rotaSteps").replaceChildren(...data.steps.map(s=>{const li=document.createElement("li");li.textContent=s;return li;}));
      draft.value=data.text;result.hidden=false;
      msg("Rapor dilinde taslak oluşturuldu. Yol isimlerini, dönüşleri ve taşınmaz girişini saha bilginize göre doğrulayın.");
    }catch(error){
      if(revision===current){
        msg((error?.name==="AbortError"?"Rota sorgusu zaman aşımına uğradı.":error?.message||"Güzergâh oluşturulamadı.")+" Manuel ulaşım tarifi kullanılabilir.");
      }
    }finally{
      clearTimeout(timer);
      if(controller===requestController){controller=null;calculate.disabled=false;}
    }
  }
  open.addEventListener("click",()=>{
    if(locked())return;
    dialog.showModal();select(null);
    restore(key,remember,"ors");restore(satKey,satRemember,"imagery");
    $("rotaKeySettings").open=false;
    $("rotaSatelliteSettings").open=false;
    checkAvailability();
    startMap();
  });
  $("rotaKapat").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{
    availabilitySeq++;availabilityPromise=null;availability={route:false,imagery:false};
    clearResult();select(null);street();key.value="";satKey.value="";consent.checked=false;
    msg("Haritadan iki nokta seçin veya koordinatları elle girin.");
  });
  load.addEventListener("click",startMap);
  $("rotaReset").addEventListener("click",()=>{
    if(locked())return;
    clearResult();origin.value="";destination.value="";$("rotaName").value="";
    updateMarks();select("origin");consent.checked=false;
    msg("Yeni başlangıç ve taşınmaz noktasını işaretleyin. Önceki kaydedilmiş tarif değişmedi.");
  });
  $("rotaStreet").addEventListener("click",()=>{street();msg("Normal harita açık. Noktalar ve güzergâh korunur.");});
  $("rotaSatellite").addEventListener("click",satellite);
  remember.addEventListener("change",()=>rememberToken(key,remember,"ors"));
  satRemember.addEventListener("change",()=>rememberToken(satKey,satRemember,"imagery"));
  $("rotaForget").addEventListener("click",()=>{tabToken("ors","");key.value="";remember.checked=false;clearResult();msg("Hatırlanan anahtar silindi.");});
  $("rotaSatelliteForget").addEventListener("click",()=>{tabToken("imagery","");satKey.value="";satRemember.checked=false;street();msg("Uydu anahtarı silindi.");});
  $("rotaPickOrigin").addEventListener("click",()=>{if(!locked())select(pick==="origin"?null:"origin");});
  $("rotaPickDestination").addEventListener("click",()=>{if(!locked())select(pick==="destination"?null:"destination");});
  [origin,destination,$("rotaName")].forEach(el=>el.addEventListener("input",onPointChanged));
  key.addEventListener("input",()=>{clearResult();if(remember.checked)tabToken("ors","");});
  satKey.addEventListener("input",()=>{if(satRemember.checked)tabToken("imagery","");if(satelliteLayer)street();});
  consent.addEventListener("change",()=>{if(!consent.checked)clearResult();});
  calculate.addEventListener("click",compute);
  verified.addEventListener("change",()=>apply.disabled=!verified.checked||!draft.value.trim());
  draft.addEventListener("input",()=>{verified.checked=false;apply.disabled=true;});
  apply.addEventListener("click",()=>{
    if(locked()||result.hidden||!verified.checked||!draft.value.trim())return;
    const field=$("ulasimTarifi");
    if(field.value.trim()&&!window.confirm("Mevcut ulaşım tarifi yeni metinle değiştirilsin mi?"))return;
    field.value=withAttribution(draft.value);
    field.dispatchEvent(new Event("input",{bubbles:true}));
    dialog.close();field.focus();
  });
}
if(typeof document!=="undefined")init();
