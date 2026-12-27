// RaporanX: two-point route draft. Map key stays in memory, never in reports.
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
export function makeDraft(name, route) {
  const all = (route.legs || []).flatMap(leg => leg.steps || []);
  if (!all.length || !Number.isFinite(route.distanceMeters) || route.distanceMeters <= 0) {
    throw new Error("Geçerli bir araç güzergâhı bulunamadı.");
  }
  // Do not silently drop turns, names or distances. Missing instructions require manual checking.
  const steps = all.map(step => {
    const instruction = passive(step.instructions);
    const meters = step.distanceMeters;
    if (!instruction || !Number.isFinite(meters) || meters < 0) {
      throw new Error("Güzergâh adımlarında eksik bilgi var. Ulaşım tarifini elle giriniz.");
    }
    return instruction + (meters > 0 ? " (yaklaşık " + distanceText(meters) + ")" : "");
  });
  return {
    steps,
    text: "Taşınmaza ulaşım, " + (plain(name) || "işaretlenen başlangıç noktası") +
      " referans alınarak sağlanmaktadır. İzlenen araç güzergâhı sırasıyla şöyledir: " +
      steps.join("; ") +
      ". Toplam yol mesafesi yaklaşık " + distanceText(route.distanceMeters) +
      " olup güzergâh sonunda taşınmazın yakınına ulaşılmaktadır."
  };
}

function init() {
  const $ = id => document.getElementById(id);
  const dialog = $("rotaDialog");
  if (!dialog) return;
  const open = $("rotaAc"), calculate = $("rotaCalculate"), load = $("rotaMapLoad");
  const origin = $("rotaOrigin"), destination = $("rotaDestination"), result = $("rotaResult");
  const status = $("rotaStatus"), draft = $("rotaDraft"), verified = $("rotaVerified"), apply = $("rotaApply");
  let map, Route, marks = [], lines = [], pick = "origin", busy = false, revision = 0, loading = null;
  const msg = value => { status.textContent = value; };
  const show = (id, flag) => { $(id).hidden = !flag; };
  const locked = () => open.disabled || $("ulasimTarifi").disabled;
  const clearResult = () => {
    revision++;
    result.hidden = true;
    draft.value = "";
    verified.checked = false;
    apply.disabled = true;
    lines.forEach(line => line.setMap(null)); lines = [];
  };
  function select(which) {
    pick = which;
    $("rotaPickOrigin").setAttribute("aria-pressed", String(pick === "origin"));
    $("rotaPickDestination").setAttribute("aria-pressed", String(pick === "destination"));
  }
  function updateMarks(fit = false) {
    if (!map) return;
    marks.forEach(m => m.setMap(null)); marks = [];
    const bounds = new google.maps.LatLngBounds();
    [origin, destination].forEach((input, i) => {
      try {
        const position = parsePoint(input.value);
        marks.push(new google.maps.Marker({map, position, label: i ? "B" : "A", title: i ? "Taşınmaz" : "Başlangıç"}));
        bounds.extend(position);
      } catch {}
    });
    if (fit && marks.length === 2) map.fitBounds(bounds, 55);
    else if (fit && marks.length === 1) { map.setCenter(marks[0].getPosition()); map.setZoom(17); }
  }
  function onPointChanged() {
    clearResult();
    updateMarks();
    if (map) msg("Noktalar değişti. Yeni güzergâhı hesaplayabilirsiniz.");
  }
  function loadGoogle(key) {
    if (window.google?.maps?.importLibrary) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      const callback = "__raporanxMapsReady";
      const cleanup = () => { delete window[callback]; clearTimeout(timer); };
      const fail = () => { cleanup(); tag.remove(); reject(new Error("Google Haritalar yüklenemedi. Anahtarı, API izinlerini ve internet bağlantısını kontrol edin.")); };
      const timer = setTimeout(fail, 20000);
      window[callback] = () => { cleanup(); resolve(); };
      window.gm_authFailure = () => {
        msg("Google Haritalar yetkilendirmesi başarısız. Anahtarı ve izinleri kontrol edip sayfayı yeniden açın.");
        calculate.disabled = true;
      };
      tag.async = true;
      tag.src = "https://maps.googleapis.com/maps/api/js?" + new URLSearchParams({key, v:"weekly", language:"tr", region:"TR", loading:"async", callback});
      tag.onerror = fail;
      document.head.appendChild(tag);
    }).catch(error => { loading = null; throw error; });
    return loading;
  }
  async function startMap() {
    if (locked() || busy) return;
    if (map) return;
    const key = $("rotaKey").value.trim() || String(window.RAPORANX_MAPS_BROWSER_KEY || "").trim();
    if (!key && !window.google?.maps?.importLibrary) { msg("Kısıtlanmış web API anahtarı giriniz."); return; }
    load.disabled = true;
    msg("Google Haritalar açılıyor…");
    try {
      await loadGoogle(key);
      const [{Map}, routes] = await Promise.all([google.maps.importLibrary("maps"), google.maps.importLibrary("routes"), google.maps.importLibrary("marker")]);
      Route = routes.Route;
      if (!Route?.computeRoutes) throw new Error("Routes API kullanılamıyor.");
      show("rotaMap", true);
      map = new Map($("rotaMap"), {center:{lat:39, lng:35}, zoom:6, mapTypeControl:true, streetViewControl:false});
      map.addListener("click", event => {
        if (locked()) return;
        const field = pick === "origin" ? origin : destination;
        field.value = event.latLng.lat().toFixed(6) + ", " + event.latLng.lng().toFixed(6);
        onPointChanged();
        if (pick === "origin") select("destination");
      });
      updateMarks(true);
      $("rotaKey").value = "";
      $("rotaKeySettings").open = false;
      calculate.disabled = false;
      msg("Haritadan A ve B noktalarını seçin veya elle koordinat girin.");
    } catch {
      msg("Harita açılamadı. API anahtarını, Maps JavaScript API / Routes API izinlerini ve faturalandırmayı kontrol edin.");
      load.disabled = false;
    }
  }
  async function compute() {
    if (!map || !Route || busy || locked()) return;
    let a, b;
    try {
      a = parsePoint(origin.value); b = parsePoint(destination.value);
      if (a.lat === b.lat && a.lng === b.lng) throw new Error("Başlangıç ve taşınmaz noktaları farklı olmalıdır.");
    } catch (error) { msg(error.message); return; }
    clearResult();
    const current = revision;
    busy = true; calculate.disabled = true;
    msg("Araç güzergâhı hesaplanıyor…");
    try {
      const response = await Route.computeRoutes({origin:a,destination:b,travelMode:"DRIVING",routingPreference:"TRAFFIC_UNAWARE",language:"tr",region:"TR",fields:["path","distanceMeters","legs.steps.instructions","legs.steps.distanceMeters"]});
      if (revision !== current || !dialog.open || locked()) return;
      const route = response.routes?.[0];
      if (!route) throw new Error("Güzergâh bulunamadı.");
      const data = makeDraft($("rotaName").value, route);
      lines = route.createPolylines();
      lines.forEach(line => line.setMap(map));
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(a); bounds.extend(b);
      (route.path || []).forEach(p => bounds.extend({lat:p.lat,lng:p.lng}));
      map.fitBounds(bounds, 55);
      $("rotaDistance").textContent = "Toplam yol mesafesi: " + distanceText(route.distanceMeters) + " · Kaynak: Google Maps";
      $("rotaSteps").replaceChildren(...data.steps.map(s => {const li = document.createElement("li"); li.textContent = s; return li;}));
      draft.value = data.text; result.hidden = false;
      msg("Taslak oluşturuldu. Yolun ve taşınmaz girişinin doğruluğunu saha bilgilerinize göre kontrol edin.");
    } catch (error) {
      if (revision === current) msg("Güzergâh oluşturulamadı. " + (error?.message || "API ayarlarını kontrol edin."));
    } finally {
      busy = false;
      calculate.disabled = !map;
    }
  }

  open.addEventListener("click", () => {
    if (locked()) return;
    dialog.showModal();
    if (!map) {
      $("rotaKeySettings").open = true;
      if (window.RAPORANX_MAPS_BROWSER_KEY || window.google?.maps?.importLibrary) startMap();
    } else { google.maps.event.trigger(map,"resize"); updateMarks(true); }
  });
  $("rotaKapat").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => { clearResult(); if (map) msg("Güzergâhı yeniden hesaplayabilirsiniz."); });
  load.addEventListener("click", startMap);
  $("rotaPickOrigin").addEventListener("click", () => select("origin"));
  $("rotaPickDestination").addEventListener("click", () => select("destination"));
  [origin,destination,$("rotaName")].forEach(el => el.addEventListener("input", onPointChanged));
  calculate.addEventListener("click", compute);
  verified.addEventListener("change", () => { apply.disabled = !verified.checked || !draft.value.trim(); });
  draft.addEventListener("input", () => { verified.checked = false; apply.disabled = true; });
  apply.addEventListener("click", () => {
    if (locked() || result.hidden || !verified.checked || !draft.value.trim()) return;
    const field = $("ulasimTarifi");
    if (field.value.trim() && !window.confirm("Mevcut ulaşım tarifi yeni metinle değiştirilsin mi?")) return;
    field.value = draft.value.trim();
    field.dispatchEvent(new Event("input", {bubbles:true}));
    dialog.close(); field.focus();
  });
}
if (typeof document !== "undefined") init();
