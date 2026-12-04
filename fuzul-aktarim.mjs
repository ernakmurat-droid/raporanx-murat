const blankFields = (...labels) => labels.map(label => [label, ""]);

const fields = (record, mapping) => Object.entries(mapping).map(([key, label]) => [
  label, String(record?.[key] ?? "").trim()
]);

export function buildSections(report) {
  const modules = report.modules ?? {};
  const edits = report.finalTextEdits ?? {};
  const location = modules.konumCevre ?? report.konumCevre ?? {};
  const tapu = modules.tapu ?? {};
  const imar = modules.imar ?? report.imarDurumu ?? report.imar ?? {};
  const documents = modules.belgeler ?? report.belgeler ?? {};
  const uavt = String(location.v1 ?? "").trim();
  const titles = Array.isArray(tapu.cokluTapular)
    ? tapu.cokluTapular.map(entry => entry?.tapuKayitBilgileri)
      .filter(entry => entry && Object.values(entry).some(value => String(value ?? "").trim()))
    : [];
  const building = modules.bina ?? report.bina ?? {};
  const units = report.bbDetayList ?? report.bbList ?? [];
  const comparisons = report.emsaller ?? report.emsalHavuzu ?? [];
  const titleFields = {
    il: "İl", ilce: "İlçe", mahalleKoy: "Mahalle / Köy", mevkii: "Mevkii",
    ada: "Ada", parsel: "Parsel", anaYuzolcumu: "Arsa yüzölçümü (m²)",
    anaNitelik: "Ana taşınmaz niteliği", blokNo: "Blok", katNo: "Kat", girisNo: "Giriş",
    bbNo: "Bağımsız bölüm no", bbNitelik: "Bağımsız bölüm niteliği",
    arsaPayi: "Arsa payı", arsaPaydasi: "Arsa paydası",
    tasinmazId: "Taşınmaz ID", tapuTarihi: "Tapu tarihi",
    ciltNo: "Cilt numarası", sayfaNo: "Sayfa numarası"
  };
  return [
    { id: "genel", title: "Genel Bilgiler", groups: [{ rows: fields(report, {
      propertyName: "Rapor adı", il: "İl", ilce: "İlçe", mahalle: "Mahalle"
    }) }] },
    { id: "konum", title: "Konum",
      note: "RaporanX’teki birleşik Cadde / Sokak bilgisini Fuzul Ev’de ilgili kutuya girin.",
      groups: [{ rows: fields({
      ...location, tamMetin: edits.konumMetin ?? location.tamMetin ?? report.konumMetni,
      v4: location.v4 || report.il, v5: location.v5 || report.ilce,
      v6: location.v6 || report.mahalle
    }, {
      v4: "İl", v5: "İlçe", v6: "Mahalle", v7: "Cadde / Sokak", v8: "Bina kapı no",
      v9: "Kat no", v10: "İç kapı no", v1: "UAVT", v2: "Koordinat X", v3: "Koordinat Y",
      tamMetin: "Konum ve çevre açıklaması"
    }).concat(blankFields("Bulvar / Cadde", "Sokak", "Semt", "Site / Lojman / Plaza adı",
      "Apartman adı", "Blok / Giriş (adres)", "Posta kodu", "Köy veya kırsal mahallede mi?")) }] },
    { id: "tapu", title: "Tapu",
      note: uavt ? undefined : "UAVT kodu Konum modülünde kayıtlı değil.",
      groups: (titles.length ? titles : [
      tapu.tapuKayitBilgileri ?? report.tapuKayitBilgileri
    ]).map((entry, index) => ({ title: `Tapu ${index + 1}`, rows: fields(entry, titleFields).concat(blankFields(
      "Taşınmaz değerleme yetkisi", "Tapunun türü", "Ana taşınmaz vasfı grubu",
      "Terk sonrası parsel yüzölçümü (m²)", "Bucak", "Pafta", "Ruhsattaki eski ada ve parsel",
      "Merkez Bankası kat bilgisi", "Eklentisi", "Parsel koordinat noktaları"
    )) })).concat({
      rows: fields({
        uavt, enerjiBelgesiVar: documents.enerjiBelgesiVar,
        kayit: edits.tapuMetinB1 ?? tapu.tapuMetniB1 ?? report.tapuMetniB1,
        takyidat: edits.tapuMetinB2 ?? tapu.tapuMetniB2 ?? report.tapuMetniB2
      }, { uavt: "Adres No (UAVT)", enerjiBelgesiVar: "Enerji Kimlik Belgesi var mı?", kayit: "Tapu açıklaması", takyidat: "Takyidat açıklaması" })
    }) },
    { id: "imar", title: "İmar Durumu",
      note: "Hesaplanan Emsal için ilgili ruhsat veya iskândaki toplam inşaat alanını, belgenin kapsamını kontrol ederek kullanın.",
      groups: [{ rows: fields({
      ...imar,
      metin: edits.imarMetin ?? report.imarMetni ?? modules.imarMetni ?? report.imar?.metin
    }, {
      nizam: "Yapı nizamı", kat: "Kat sayısı", lejant: "Lejant", taks: "Plan TAKS",
      kaks: "Plan KAKS (Emsal)", hesaplananEmsal: "Hesaplanan Emsal (m²)", imarPlaniOnayTarihi: "İmar planı onay tarihi",
      terk: "Terk miktarı (m²)", metin: "İmar durumu açıklaması"
    }).concat(blankFields("Plan ölçeği", "Tercihli kullanım alanı",
      "Hmax", "Ön çekme mesafesi", "Arka çekme mesafesi", "Yan çekme mesafesi",
      "Minimum cephe şartı", "Tevhid şartı", "18. madde imar uygulaması problemi")) }] },
    { id: "belgeler", title: "Belgeler", groups: [{ rows: fields({
      ...documents,
      iskanVar: typeof documents.iskanVar === "boolean" ? (documents.iskanVar ? "Evet" : "Hayır") : documents.iskanVar,
      metin: edits.belgelerMetin ?? report.belgelerMetni ?? modules.belgelerMetni ?? report.belgeler?.metin
    }, { iskanVar: "İskân var mı?", projeTarihiText: "Mimari proje tarihi",
      belediye: "Belgelerin incelendiği belediye", metin: "İncelenen belgeler"
    }).concat(blankFields("Ruhsat toplam inşaat alanı (m²)", "İskân toplam inşaat alanı (m²)",
      "Mimari proje onay numarası", "İncelenen diğer belgeler ve araştırmalar")) }] },
    { id: "bina", title: "Bina", groups: [{ rows: fields({
      ...building, metin: edits.binaMetin ?? (building.metin || building.binaMetni || report.binaMetni)
    }, {
      binaTipi: "Bina tipi", arsaAlani: "Arsa alanı (m²)", nizam: "Yapı nizamı",
      yapiSinifi: "Yapı sınıfı", hangiBlok: "Blok", bodrumKatSayisi: "Bodrum kat sayısı",
      normalKatSayisi: "Normal kat sayısı", toplamBagimsizBolum: "Bağımsız bölüm sayısı",
      disCephe: "Dış cephe", asansor: "Asansör", isinma: "Isınma", metin: "Bina açıklaması"
    }).concat(blankFields("Yapının inşa tarzı", "Deprem bölgesi", "Gözlemsel hasar durumu",
      "Deprem dayanıklılık ve hasar durumu", "Açık otopark", "Kapalı otopark",
      "Özel güvenlik", "Açık yüzme havuzu", "Kapalı yüzme havuzu")) }] },
    { id: "bb", title: "Bağımsız Bölüm", groups: (units.length ? units : [{}]).map((unit, index) => {
      const detail = unit?.bbDetay ?? unit;
      return { title: unit?.baslik || `Bağımsız bölüm ${index + 1}`, rows: fields({
        ...detail, metin: unit?.taslakMetin || unit?.metin || detail?.taslakMetin
      }, {
        bbNo: "Bağımsız bölüm no", kat: "Kat", kapiNo: "Kapı no", nitelik: "Nitelik",
        alanNet: "Net alan (m²)", alanBrut: "Brüt alan (m²)", metin: "Bağımsız bölüm açıklaması"
      }).concat(blankFields("İlk el / İkinci el", "Konut tipi", "Mevcut brüt inşaat alanı (m²)",
        "Yasal brüt inşaat alanı (m²)", "Kullanım durumu", "Yapım yılı", "Yapı kalitesi",
        "Bakım ve tadilat ihtiyacı", "Manzara durumu", "Yasal oda sayısı", "Mevcut oda sayısı")) };
    }).concat({ rows: fields({ metin: edits.bbMetin ?? modules.bagimsizBolum?.text ?? report.bagimsizBolumMetni }, {
      metin: "Bağımsız bölüm rapor metni"
    }) }) },
    { id: "degerleme", title: "Değerleme", groups: [{ rows: blankFields(
      "Değerleme uzmanı görüşü", "Satış kabiliyeti", "Yasal durum değeri",
      "Mevcut durum değeri", "Acil satış (yasal değer)", "Acil satış (mevcut değer)",
      "Sigorta değeri", "Tamamlanması hâlinde yasal değer",
      "Tamamlanması hâlinde mevcut değer", "Aylık kira", "Aylık birim kira değeri",
      "Tahmini inşaat bitiş süresi"
    ) }] },
    { id: "emsal", title: "Emsaller", note: comparisons.length < 4
      ? `Fuzul Ev en az 4 emsal ister. Bu raporda ${comparisons.length} emsal kayıtlı.`
      : `${comparisons.length} emsal kayıtlı.`, groups: (comparisons.length ? comparisons : [{}]).map((entry, index) => ({
        title: comparisons.length ? `Emsal ${index + 1}` : "Emsal giriş alanları", rows: fields(entry, {
          f1: "Kaynak / Telefon", f3: "Konum / Yakınlık", f4: "Bina kat sayısı",
          f5: "Bulunduğu kat", f6: "Oda sayısı", f7: "Beyan alanı (m²)", f8: "Tahmini alan (m²)",
          f9: "Taşınmaz cinsi", f10: "İstenen fiyat (TL)", f11: "Durumu", f14: "Pazarlık payı (%)",
          f12: "Olumlu şerefiye (%)", f13: "Olumsuz şerefiye (%)",
          f17: "Düzeltilmiş birim değer (TL/m²)", f18: "Koordinat", anaMetin: "Emsal açıklaması"
        }).concat(blankFields("Beyan eden kişi / kurum", "Beyan eden telefon", "İl", "İlçe",
          "Mahalle / Köy", "Semt", "Cadde / Bulvar", "Sokak", "Site / Lojman / Plaza adı",
          "Apartman adı", "Bina kapı no", "Kapı no", "Ada", "Parsel", "Enlem", "Boylam",
          "Bina yapım yılı", "Pazarlıklı fiyat", "Konum ve şerefiye düzeltmesi",
          "İnşaat kalitesi düzeltmesi"))
      })).concat({ rows: fields({ metin: edits.emsalMetin ?? modules.emsal?.text ?? report.emsalFinalMetni }, {
        metin: "Değerleme ve emsal rapor metni"
      }) }) }
  ];
}

export function buildZiraatSections(report) {
  const sections = buildSections(report);
  const [ , konum, tapu, imarSection, belgeSection ] = sections;
  const modules = report.modules ?? {};
  const imar = modules.imar ?? report.imarDurumu ?? report.imar ?? {};
  const documents = modules.belgeler ?? report.belgeler ?? {};
  const fieldsInOrder = (values, labels) => labels.map(label => [label, values.get(label) ?? ""]);
  const titleGroups = tapu.groups.filter(group => group.title);
  const building = modules.bina ?? report.bina ?? {};
  const units = report.bbDetayList ?? report.bbList ?? [];
  const address = modules.konumCevre ?? report.konumCevre ?? {};
  const addressValues = new Map(konum.groups[0].rows);
  const takyidat = new Map(tapu.groups.at(-1).rows).get("Takyidat açıklaması");
  const belgeMetni = new Map(belgeSection.groups[0].rows).get("İncelenen belgeler");
  const imarMetni = new Map(imarSection.groups[0].rows).get("İmar durumu açıklaması");
  const iskanTarihi = documents.iskanlar?.length === 1 ? documents.iskanlar[0]?.tarih_raw : "";
  const comparisons = report.emsaller?.length ? report.emsaller : (report.emsalHavuzu ?? []);
  return [
    {
      id: "merkez-bankasi", title: "Merkez Bankası Verileri",
      note: "Açılır listelerde kayıtlı bilgiye karşılık gelen seçeneği Ziraat’ta seçin. GABİM penceresi için GABİM Bilgileri bölümünü açın.",
      groups: [{ rows: fields({
        taks: imar.taks,
        kaks: imar.kaks,
        lejant: imar.lejant,
        nizam: imar.nizam,
        hesaplananEmsal: imar.hesaplananEmsal,
        kentsel: imar.kentsel,
        enerjiSinifi: documents.enerjiSinifi
      }, {
        tapuTuru: "Tapu türü",
        enerjiSinifi: "Enerji sınıfı",
        planOlcegi: "İmar planı ölçeği",
        tercihliKullanim: "Tercihli kullanım alanı olma durumu",
        kaks: "KAKS",
        taks: "TAKS",
        hmax: "Hmax",
        yapimYili: "Yapım yılı",
        lejant: "İmar lejandı",
        lejantAciklama: "İmar lejandı açıklama",
        hesaplananEmsal: "Hesaplanan emsal (m²)",
        terkSonrasi: "Terk sonrası parselin yüzölçümü (m²)",
        arsaBirimDegeri: "Arsa-arazi değeri (TL/m²)",
        nizam: "Yapı nizamı",
        nizamAciklama: "Yapı nizamı açıklama",
        depremHasar: "Depreme dayanıklılık ve hasar durumu",
        depremDerecesi: "Deprem derecesi",
        kentsel: "Kentsel dönüşüm bölgesi",
        buyukYatirim: "Büyük yatırım projesi olması",
        markaliKonut: "Markalı konut proje yoğunluğu",
        yapilasma: "Genel yapılaşma hızı",
        ticariGelisme: "Ticari faaliyet gelişme hızı",
        turizm: "Turizm gelişme potansiyeli",
        sanayilesme: "Sanayileşme hızı",
        anaNitelik: "Tapu senedindeki ana gayrimenkul niteliği",
        anaNitelikAciklama: "Tapu senedindeki gayrimenkul niteliği açıklama",
        fiiliKullanim: "Değerleme konusu gayrimenkulün fiilî kullanım amacı",
        fiiliKullanimAciklama: "Fiilî kullanım amacı açıklama",
        fiiliKullanimDiger: "Fiilî kullanım amacı diğer",
        kira: "Kira bedeli (TL/m²)"
      }) }]
    },
    {
      id: "gabim", title: "GABİM Bilgileri",
      note: "Bu alanlar Ziraat’ta Konut seçiliyken görünen pencereye göre sıralanmıştır. Talep referansını ve gayrimenkul seçimini Ziraat ekranında kontrol edin. Bankada zorunlu gösterilen boş alanları tamamlayın.",
      groups: (units.length ? units : [{}]).map(unit => {
        const detail = unit?.bbDetay ?? unit ?? {};
        return {
          title: detail.bbNo ? `Bağımsız bölüm ${detail.bbNo}` : undefined,
          key: unit?.bbid ?? (detail.bbNo ? `bb-${detail.bbNo}` : units.length ? undefined : "tek"),
          rows: fields({
            count_mutfak: detail.count_mutfak,
            count_oda: detail.count_oda,
            count_salon: detail.count_salon,
            count_banyo: detail.count_banyo,
            count_balkon: detail.count_balkon,
            cephe: Array.isArray(detail.cepheler) ? detail.cepheler.join(", ") : "",
            lejant: imar.lejant,
            kentsel: imar.kentsel,
            hesaplananEmsal: imar.hesaplananEmsal,
            toplamBagimsizBolum: building.toplamBagimsizBolum,
            asansor: { vardır: "Var", yoktur: "Yok" }[building.asansor] ?? building.asansor,
            yapiSinifi: building.yapiSinifi === "Diğer" ? building.yapiSinifiDiger : building.yapiSinifi,
            isinma: building.isinma,
            enerjiSinifi: documents.enerjiSinifi,
            iskanVar: typeof documents.iskanVar === "boolean" ? (documents.iskanVar ? "Var" : "Yok") : ""
          }, {
            fiiliKullanim: "Fiilî kullanım amacı", tapuTuru: "Tapu türü",
            lejant: "İmar lejandı", depremDerecesi: "Deprem derecesi",
            toplamBagimsizBolum: "Toplam bağımsız bölüm sayısı",
            zincirIsletme: "Zincir işletme mi?", ustHakki: "Üst hakkı mı?",
            kentsel: "Kentsel dönüşüm bölgesi", site: "Site içerisinde mi?",
            guvenlik: "Güvenlik var mı?", asansor: "Asansör var mı?",
            hesaplananEmsal: "Hesaplanan emsal (m²)", ulasim: "Ulaşım imkânı",
            buyukYatirim: "Çevresinde büyük yatırım projeleri var mı?",
            markaliKonut: "Çevresinde markalı konut projelerinin yoğunluğu",
            yapilasma: "Çevresinin genel yapılaşma hızı", ticariGelisme: "Çevresinde ticari alanların gelişme hızı",
            turizm: "Çevresinin turizm gelişme potansiyeli",
            acikOtopark: "Açık otopark var mı?", kapaliOtopark: "Kapalı otopark var mı?",
            yuzmeHavuzu: "Yüzme havuzu var mı?", tercihliKullanim: "Tercihli kullanım alanı mı?",
            iskanVar: "Yapı kullanma izin belgesi var mı?",
            insaatKalitesi: "İnşaat kalitesi", depremHasar: "Depreme dayanıklılık ve hasar durumu",
            yapimYili: "Yapım yılı", katSayisi: "Yapı kat sayısı",
            yapiSinifi: "Yapı sınıfı ve grubu", yapiCinsi: "Yapı cinsi",
            enerjiSinifi: "Enerji sınıfı", insaatSeviyesi: "İnşaat seviyesi",
            konutTuru: "Konut türü", count_mutfak: "Mutfak",
            count_oda: "Oda sayısı", count_salon: "Salon sayısı",
            count_banyo: "Banyo sayısı", count_balkon: "Balkon sayısı",
            cephe: "Cephe", isinma: "Isınma sistemi"
          })
        };
      })
    },
    {
      id: "tapu", title: "Tapu Bilgileri", note: tapu.note,
      groups: titleGroups.map((group, index) => {
        const values = new Map(group.rows);
        const pay = values.get("Arsa payı");
        const payda = values.get("Arsa paydası");
        values.set("Arsa payı / paydası", pay?.includes("/") ? pay : pay && payda ? pay + "/" + payda : "");
        values.set("Parsel yüzölçümü (m²)", values.get("Arsa yüzölçümü (m²)"));
        values.set("Tescil tarihi", values.get("Tapu tarihi"));
        values.set("Zemin no", values.get("Taşınmaz ID"));
        return { title: group.title, key: JSON.stringify([
          "tapu", values.get("Ada"), values.get("Parsel"), values.get("Blok"),
          values.get("Bağımsız bölüm no"), index
        ]), rows: fieldsInOrder(values, [
          "İl", "İlçe", "Köy / Mahalle türü", "Mahalle / Köy", "Parsel yüzölçümü (m²)",
          "Kat", "Blok", "Bucağı", "Sokağı", "Bağımsız bölüm no", "Zemin no",
          "Daire no", "Cilt numarası", "Arsa payı / paydası", "Sayfa numarası",
          "Bağımsız bölüm niteliği", "Ada", "Mevkii", "Parsel", "Ana taşınmaz niteliği",
          "Pafta", "Tescil tarihi", "Enlem", "Boylam", "Malik sayısı",
          "Malik adı soyadı", "Hisse", "Yevmiye no", "Mülkiyet durumu",
          "Nitelik grubu", "Nitelik grubu açıklaması"
        ]) };
      }).concat({ rows: fieldsInOrder(new Map(tapu.groups.at(-1).rows), [
        "Adres No (UAVT)", "Tapu açıklaması", "Takyidat açıklaması"
      ]) })
    },
    {
      id: "nitelik", title: "Gayrimenkul Nitelik Bilgileri",
      note: "Satış kanaati Excel dosyası varsa Ziraat ekranından yükleyin. Olumlu ve olumsuz faktörleri bankada ayrı satırlar olarak ekleyin.",
      groups: [{
        title: "Ana gayrimenkulün özellikleri", key: "bina",
        rows: fields({
          toplamBagimsizBolum: building.toplamBagimsizBolum,
          binaMetni: report.finalTextEdits?.binaMetin ?? (building.metin || building.binaMetni || report.binaMetni),
          yapiSinifi: building.yapiSinifi === "Diğer" ? building.yapiSinifiDiger : building.yapiSinifi
        }, {
          yapimYili: "Yapım yılı", katAdedi: "Kat adedi",
          toplamBagimsizBolum: "Bağımsız bölüm adedi", insaatAlani: "İnşaat alanı (m²)",
          binaMetni: "Diğer / Açıklama", mustemilat: "Müştemilat, çevre düzenlemeleri ve diğer özellikleri",
          yapiCinsi: "Yapı cinsi", yapiCinsiAciklama: "Yapı cinsi açıklama",
          tesisat: "Mevcut tesisat", tesisatAciklama: "Mevcut tesisat açıklama",
          iscilik: "İşçilik ve malzeme", iscilikAciklama: "İşçilik ve malzeme açıklama",
          yapiSinifi: "Yapı sınıfı ve grubu", yapiSinifiAciklama: "Yapı sınıfı ve grubu açıklama",
          otopark: "Otopark", otoparkAciklama: "Otopark açıklama",
          guvenlik: "Güvenlik", guvenlikAciklama: "Güvenlik açıklama"
        })
      }, {
        title: "Faktörler ve analiz", key: "analiz",
        rows: blankFields("Olumlu faktörler", "Olumsuz faktörler", "Analizler, değerlendirme ve hesaplamalar")
      }, ...(units.length ? units : [{}]).map(unit => {
        const detail = unit?.bbDetay ?? unit ?? {};
        const legal = Number(detail.alanBrut);
        const difference = Number(detail.ilaveBrut || 0);
        const existing = legal + (detail.farkVar === "evet" ? difference : 0);
        return {
          title: detail.bbNo ? `Bağımsız bölüm ${detail.bbNo}` : "Bağımsız bölümün özellikleri",
          kind: "bagimsiz-bolum",
          key: unit?.bbid ?? (detail.bbNo ? `bb-${detail.bbNo}` : units.length ? undefined : "tek"),
          rows: fields({
            count_salon: detail.count_salon, count_oda: detail.count_oda,
            count_banyo: detail.count_banyo, count_wc: detail.count_wc,
            count_balkon: detail.count_balkon, isinma: building.isinma,
            mevcut: legal > 0 && Number.isFinite(existing) && existing > 0 ? Number(existing.toFixed(2)) : "",
            yasal: legal > 0 && Number.isFinite(legal) ? legal : "",
            insai: detail.farkVar === "evet" ? detail.farkAciklama : ""
          }, {
            count_salon: "Salon", count_oda: "Oda", count_banyo: "Banyo", count_wc: "Tuvalet",
            count_balkon: "Balkon", diger: "Birimler – diğer / açıklama",
            isinma: "Isıtma sistemi", isinmaAciklama: "Isıtma sistemi açıklama",
            iscilik: "Bağımsız bölüm işçilik ve malzeme", iscilikAciklama: "Bağımsız bölüm işçilik ve malzeme açıklama",
            mevcut: "Mevcut brüt alan (m²)", yasal: "Yasal brüt alan (m²)",
            insai: "İnşai özellikler, tadilat ihtiyacı ve eksik imalatlar"
          })
        };
      }), {
        title: "Satış kanaati", key: "satis",
        rows: blankFields("Eksperin satışa ilişkin kanaati", "Satış kanaati açıklama")
      }]
    },
    {
      id: "incelemeler", title: "İncelemeler",
      note: "Ziraat’ta takyidatı her taşınmaz için kontrol edip Takyidatı Kaydet düğmesiyle kaydedin. Takyidat Yok seçilirse açıklama girin. Ek Bilgiler’de bankanın etkin gösterdiği tüm soruları tamamlayın.",
      groups: [{
        title: "Yasal kısıtlamalar ve takyidat", key: "yasal-kisitlamalar",
        multiline: ["Yasal kısıtlamalar", "Takyidat açıklaması"],
        rows: fields({ takyidat }, {
          takyidat: "Yasal kısıtlamalar", takyidatYok: "Takyidat yok",
          tumTasinmazlar: "Takyidatı tüm taşınmazlara ekle",
          takyidatTip: "Takyidat tip", takyidatTur: "Takyidat tür",
          takyidatSablon: "Takyidat şablon", takyidatAciklama: "Takyidat açıklaması"
        })
      }, {
        title: "Ruhsat, mimari proje ve yasal izinler", key: "izinler",
        multiline: ["İmar durumu", "Proje, yapı ruhsatı ve yapı kullanma izin belgesi", "İncelenen kurum açıklaması"],
        rows: fields({
          imarMetni, belgeMetni, iskanTarihi,
          iskan: typeof documents.iskanVar === "boolean" ? (documents.iskanVar ? "Evet" : "Hayır") : "",
          enerjiBelgesi: typeof documents.enerjiBelgesiVar === "boolean" ? (documents.enerjiBelgesiVar ? "Var" : "Yok") : "",
          enerjiBelgeNo: documents.enerjiBelgeNo, enerjiSinifi: documents.enerjiSinifi,
          kurumAciklama: documents.belediye
        }, {
          imarMetni: "İmar durumu", belgeMetni: "Proje, yapı ruhsatı ve yapı kullanma izin belgesi",
          iskan: "Yapı kullanma izin belgesi var mı?", iskanTarihi: "Yapı kullanma izin belgesi tarihi",
          belediyeSinirlari: "Belediye sınırları içinde mi?", kurum: "İnceleme yapılan kurumlar",
          kurumAciklama: "İncelenen kurum açıklaması", enerjiBelgesi: "Enerji kimlik belgesi",
          enerjiBelgeNo: "Enerji kimlik belge no", enerjiSinifi: "Enerji sınıfı"
        })
      }, {
        title: "Mevcut ve yasal durum karşılaştırması", key: "aykirilik",
        multiline: ["Aykırılığın açık tanımlanması", "Yapılmış işlem açıklaması"],
        rows: fields({ yikim: { evet: "Evet", hayir: "Hayır" }[documents.yikim] }, {
          karsilastirma: "Mevcut-yasal durum karşılaştırması ve aykırı imalatlar",
          aciklama: "Aykırılığın açık tanımlanması",
          gidermeKarari: "Aykırılığın giderilmesi kararı var mı?",
          gidermeTarihi: "Aykırılığın giderilmesi kararı tarihi",
          yikim: "Yıkım kararı var mı?", yikimTarihi: "Yıkım kararı tarihi",
          yapilanIslem: "Yapılmış bir işlem var mı?", islemAciklama: "Yapılmış işlem açıklaması",
          giderilebilirlik: "Aykırılığın giderilmesi imkânı", yasalSurec: "Aykırılığa ilişkin yasal süreç"
        })
      }, {
        title: "Makine ve teçhizat", key: "makine",
        multiline: ["Makine ve teçhizata ilişkin değerlendirmeler"],
        rows: blankFields("Makine ve teçhizata ilişkin değerlendirmeler")
      }, {
        title: "Ek Bilgiler", key: "ek",
        rows: fields({ imarOnayTarihi: imar.imarPlaniOnayTarihi }, {
          mucavir: "Mücavir alan içinde mi?", kamulastirma: "Kamulaştırma var mı?",
          yapiYasagi: "Yapı yasağı var mı?", toplulastirma: "Bölgede toplulaştırma var mı?",
          yapilasmaHakki: "Tek başına yapılaşma hakkı var mı?", riskliAlan: "Riskli alanda mı?",
          sulama: "Bölgede sulama imkânı var mı?", planTuru: "Plan türü",
          planAdi: "Plan adı", planOlcegi: "İmar plan ölçeği",
          planOnayTarihi: "Plan onay tarihi", imarOnayTarihi: "İmar planı onay tarihi",
          yapilasmaFonksiyonu: "Yapılaşma fonksiyonu", aciklama: "Açıklama (Diğer)"
        })
      }]
    },
    {
      id: "konum", title: "Adres, Konum ve Mevcut Kullanım",
      note: "UAVT kayıtlıysa kodu Ziraat’ta girip Adres Bilgilerini Getir düğmesini kullanın. Cadde / Sokak birleşik geliyorsa ilgili kutuyu bankada kontrol edin.",
      groups: [{
        title: "Değerlemeye ilişkin bilgiler", key: "rapor",
        rows: blankFields("Ekspertiz tarihi", "Rapor no (Firma)")
      }, {
        title: "Gayrimenkule ilişkin bilgiler", key: "cevre",
        rows: [["Konumu ve çevresel özellikleri", addressValues.get("Konum ve çevre açıklaması") ?? ""]]
          .concat(blankFields("Bölgenin gelişimine ilişkin analiz", "Zemin sınıfı"),
            [["Bölgedeki yapılaşma durumu", String(address.v12 ?? "").trim()]],
            blankFields("Bölgedeki gayrimenkullere olan arz / talep",
              "Aynı nitelikteki gayrimenkullere olan arz / talep", "Gayrimenkul değeri eğilimi", "Elden çıkarılabilme süresi"))
      }, {
        title: "Adres", key: "adres",
        rows: fieldsInOrder(addressValues, [
          "UAVT", "İl", "İlçe", "Mahalle", "Semt", "Mevkii", "Köy", "Cadde / Sokak",
          "Cadde", "Sokak", "Site adı", "Apartman adı", "Blok no", "Kat no",
          "İç kapı no", "Posta kodu", "Bina kapı no", "Koordinat X", "Koordinat Y"
        ])
      }, {
        title: "Mevcut kullanım", key: "kullanim",
        rows: blankFields("Mevcut kullanım durumu", "Gayrimenkul kullanım türü",
          "Açıklama / faaliyet konusu", "Üst faaliyet konusu", "Alt faaliyet konusu", "Mesken türü")
      }]
    },
    {
      id: "degerleme", title: "Değerleme",
      groups: [{
        title: "Değerleme açıklaması ve tutarlar", key: "degerler",
        multiline: ["Açıklamalar"],
        rows: fields({
          aciklama: report.finalTextEdits?.emsalMetin ?? modules.emsal?.text ?? report.emsalFinalMetni
        }, {
          aciklama: "Açıklamalar",
          mevcut: "Mevcut durum değeri (TL)",
          acilMevcut: "Acil satış – mevcut durum değeri (TL)",
          sigorta: "Sigortaya esas değer (TL)",
          kira: "Kira değeri (TL)",
          makine: "Makine-teçhizat değeri (TL)",
          acilYasal: "Acil satış – yasal durum değeri (TL)",
          yasal: "Yasal değer (TL)"
        })
      }, {
        title: "Natamam yapı değeri", key: "natamam",
        rows: fields({ bitmislik: documents.bitmislikOrani }, {
          bitmislik: "Bitmişlik seviyesi (%)",
          harcama: "Tamamlanması için yapılması gereken yaklaşık harcama (TL)",
          bitmis: "Bitmesi hâlindeki değer (TL)",
          bitmisMevcut: "Bitmesi hâlindeki mevcut durum değeri (TL)"
        })
      }, {
        title: "Onay bölümü", key: "onay",
        rows: blankFields("Kontrol", "Onay")
      }]
    },
    {
      id: "emsal", title: "Emsal Bilgileri",
      note: `Ziraat 4 emsal girişi istiyor. Raporunuzda ${comparisons.length} emsal kayıtlı. Tahmini alanı, birim fiyatı ve yıldızlı alanları bankaya girmeden önce kontrol edin.`,
      groups: comparisons.map((entry, index) => {
        const [latitude, longitude] = String(entry.f18 ?? "").trim().match(
          /^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/
        )?.slice(1) ?? String(entry.f18 ?? "").trim().match(
          /^([+-]?\d+[,.]\d+)\s*[;\s]\s*([+-]?\d+[,.]\d+)$/
        )?.slice(1) ?? [];
        const validCoordinates = latitude && longitude &&
          Math.abs(Number(latitude.replace(",", "."))) <= 90 &&
          Math.abs(Number(longitude.replace(",", "."))) <= 180;
        const price = Number(String(entry.f10 ?? "").trim().replace(/\s/g, "")
          .replace(/\.(?=\d{3}(?:\.|,|$))/g, "").replace(",", "."));
        const area = Number(String(entry.f8 ?? "").trim().replace(",", "."));
        const unitPrice = price > 0 && area > 0 && Number.isFinite(price / area)
          ? (price / area).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : "";
        const phone = String(entry.f1 ?? "").match(/(?:^|\s)((?:\+90\s*|0)?5\d{2}[\s-]*\d{3}[\s-]*\d{2}[\s-]*\d{2})\s*$/);
        const source = phone ? String(entry.f1).slice(0, phone.index).replace(/[\s-]+$/, "") : entry.f1;
        return {
          title: `Emsal ${index + 1}`,
          key: entry.id ?? JSON.stringify([index, entry.f1, entry.f3, entry.f10, entry.f18]),
          multiline: ["Emsal açıklaması", "Emsal genel açıklama"],
          rows: fields({
            ...entry, source, phone: entry.f2 || phone?.[1], unitPrice,
            latitude: validCoordinates ? latitude.replace(".", ",") : "",
            longitude: validCoordinates ? longitude.replace(".", ",") : ""
          }, {
            f11: "Emsal durum", satisTarihi: "Satış tarihi",
            f9: "Emsal niteliği", yapimYili: "Bina yapım yılı",
            f5: "Bulunduğu kat", f6: "Oda sayısı (konutlar için)",
            f7: "Beyan edilen alan (m²)", f8: "Gerçek alan (m²)",
            f10: "İstenilen fiyat (TL)", unitPrice: "Birim fiyat (TL/m²)",
            serefiyeduzeltmesi: "Konum ve şerefiye düzeltmesi",
            kaliteDuzeltmesi: "İnşaat kalitesi düzeltmesi",
            latitude: "Enlem", longitude: "Boylam", mesafe: "Konu mülk mesafesi",
            source: "Beyan sahibi kişi/kurum", phone: "Emsalin telefonu",
            ada: "Ada", parsel: "Parsel", arsaAlani: "Arsa alanı (m²)",
            anaMetin: "Emsal açıklaması", genelAciklama: "Emsal genel açıklama"
          })
        };
      })
    },
    {
      id: "onceki-rapor", title: "Aynı Gayrimenkule İlişkin Önceki Raporlar",
      note: "Varsa her önceki raporu Ziraat’ta Yeni bağlantısıyla ayrı satır olarak ekleyin.",
      groups: [{ key: "onceki", rows: blankFields("Aynı gayrimenkul yok", "Talep referansı", "Rapor tarihi", "Rapor numarası") }]
    }
  ];
}

export function ziraatModuleSections(sections, module) {
  const moduleSections = {
    konum_cevre: { konum: true },
    tapu_kayit: { tapu: true, incelemeler: ["yasal-kisitlamalar"] },
    imar: { "merkez-bankasi": true, incelemeler: ["ek"] },
    belgeler: { incelemeler: ["izinler", "aykirilik"] },
    bina: { gabim: true, nitelik: ["bina"] },
    "bagimsiz-bolum-detay": { nitelik: ["bagimsiz-bolum"] },
    emsal: { emsal: true, degerleme: true, "onceki-rapor": true, nitelik: ["analiz", "satis"], incelemeler: ["makine"] }
  };
  const selected = moduleSections[module] ?? {};
  return sections.flatMap(section => {
    const selection = selected[section.id];
    if (!selection) return [];
    if (selection === true) return [section];
    const groups = section.groups.filter(group =>
      selection.includes(group.kind ?? group.key));
    return groups.length ? [{ ...section, groups }] : [];
  });
}

function setup() {
  const get = id => document.getElementById(id);
  const status = get("status");
  const params = new URLSearchParams(location.search);
  const isZiraat = params.get("bank") === "ziraat";
  const isReportEntry = isZiraat && params.get("from") === "module";
  if (isZiraat) {
    const title = isReportEntry ? "Ziraat Rapor Bilgileri" : "Ziraat Aktarımı";
    document.title = title + " • RaporanX";
    get("transfer-title").textContent = title;
    get("transfer-instructions").textContent = isReportEntry
      ? "Raporu hazırlarken boş alanları doldurup kaydedin. Kaydettiğiniz bilgiler Ziraat aktarımında da görünür."
      : "Ziraat ekspertiz ekranında Merkez Bankası Verileri ile başlayın. Ardından tapu ve konum bilgilerini ilgili alanlara yapıştırın.";
  }
  const rid = params.get("rid")?.trim();
  if (!rid || rid.includes("/")) {
    status.textContent = "Rapor kimliği bulunamadı. Ana sayfadan raporu açın.";
    return;
  }
  const fromFinal = params.get("from") === "final";
  const backPage = fromFinal ? "/rapor-olustur.html" : "/rapor-detay.html";
  get("back").href = backPage + "?rid=" + encodeURIComponent(rid);
  if (fromFinal) get("back").textContent = "← Rapor Oluştur ekranına dön";
  if (isReportEntry) {
    get("back").hidden = true;
    get("sections").hidden = true;
  }

  function append(parent, tag, label = "") {
    const element = document.createElement(tag);
    element.textContent = label;
    parent.append(element);
    return element;
  }

  function copyButton(parent, label, value, description) {
    if (isReportEntry) return;
    const button = append(parent, "button", label);
    button.type = "button";
    button.setAttribute("aria-label", description + " kopyala");
    button.addEventListener("click", async () => {
      get("manual").hidden = true;
      try {
        await navigator.clipboard.writeText(value);
        status.textContent = description + " kopyalandı.";
      } catch {
        const textarea = get("manual-text");
        get("manual").hidden = false;
        textarea.value = value;
        textarea.focus();
        textarea.select();
        status.textContent = "Metin kopyalamaya hazır.";
      }
    });
  }

  function showSection() {
    if (isReportEntry) return;
    const sections = Array.from(get("data").children);
    const selected = sections.find(section => "#" + section.id === location.hash) ?? sections[0];
    for (const section of sections) section.hidden = section !== selected;
    for (const link of get("sections").children) {
      link.setAttribute("aria-current", String(link.hash === "#" + selected?.id));
    }
    return selected;
  }

  window.addEventListener("hashchange", () => {
    showSection()?.scrollIntoView({ block: "start" });
  });

  function render(report, saveZiraat) {
    get("report").textContent = report.propertyName || report.mulkAdi || "Gayrimenkul raporu";
    const allText = [];
    const inputs = new Map();
    let sections = isZiraat ? buildZiraatSections(report) : buildSections(report);
    if (isReportEntry) sections = ziraatModuleSections(sections, params.get("module"));
    for (const { id, title, note, groups } of sections) {
      const editable = isZiraat;
      const savedKey = (block, label) => JSON.stringify([id, block.key ?? "", label]);
      const savedValue = (block, label, value) =>
        editable && !value ? (report.ziraatAktarim?.[savedKey(block, label)] ?? "") : value;
      if (!isReportEntry) {
        const link = append(get("sections"), "a", title);
        link.href = "#" + id;
      }
      const section = append(get("data"), "section");
      section.id = id;
      const header = append(section, "header");
      append(header, "h2", title);
      const groupTexts = groups.map(block => {
        const values = block.rows.map(([label, value]) => [label, savedValue(block, label, value)])
          .filter(([, value]) => value).map(([label, value]) => label + ": " + value);
        return values.length ? [block.title, ...values].filter(Boolean).join("\n") : "";
      });
      const sectionText = groupTexts.filter(Boolean).join("\n\n");
      if (sectionText) {
        allText.push(title + "\n" + sectionText);
        copyButton(header, "Bölümü kopyala", sectionText, title + " bölümü");
      }
      if (note) append(section, "p", note);

      // The last Emsaller group contains report-wide notes, not an individual comparable.
      const emsalCount = id === "emsal" && !isReportEntry
        ? (isZiraat ? groups.length : groups.length > 2 ? groups.length - 1 : 0) : 0;
      const switcher = emsalCount ? append(section, "div") : null;
      if (switcher) {
        switcher.className = "emsal-switcher";
        switcher.setAttribute("role", "group");
        switcher.setAttribute("aria-label", "Emsal seç");
      }
      const choices = [];
      for (const [index, block] of groups.entries()) {
        const group = append(section, "div");
        group.className = "group";
        if (block.title) {
          const groupHeader = append(group, "header");
          append(groupHeader, "h3", block.title);
          if (id === "emsal" && groupTexts[index]) {
            copyButton(groupHeader, "Bu emsali kopyala", groupTexts[index], block.title);
          }
        }
        if (index < emsalCount) {
          const button = append(switcher, "button", block.title);
          button.type = "button";
          group.id = "emsal-panel-" + index;
          button.setAttribute("aria-controls", group.id);
          button.setAttribute("aria-pressed", String(index === 0));
          group.hidden = index !== 0;
          choices.push({ button, group });
          button.addEventListener("click", () => {
            for (const choice of choices) {
              const selected = choice.button === button;
              choice.button.setAttribute("aria-pressed", String(selected));
              choice.group.hidden = !selected;
            }
          });
        }
        const grid = append(group, "div");
        grid.className = "fields";
        for (const [label, sourceValue] of block.rows) {
          const value = savedValue(block, label, sourceValue);
          const row = append(grid, "div");
          const multiline = block.multiline?.includes(label);
          row.className = multiline || value.length > 90 || value.includes("\n") ? "field field-wide" : "field";
          const content = append(row, "div");
          append(content, "strong", label);
          if (editable && !sourceValue && (block.key !== undefined || groups.length === 1 || id === "tapu")) {
            const input = append(content, multiline ? "textarea" : "input");
            if (multiline) input.rows = 4;
            else input.type = "text";
            input.setAttribute("aria-label", [block.title, label].filter(Boolean).join(" – "));
            input.defaultValue = value;
            inputs.set(savedKey(block, label), input);
            if (value) copyButton(row, "Kopyala", value, label);
            continue;
          }
          const display = append(content, "span", value);
          if (value) copyButton(row, "Kopyala", value, label);
          else {
            display.className = "empty-value";
            display.setAttribute("aria-label", "Boş");
          }
        }
      }
    }
    showSection();
    if (allText.length) copyButton(get("copy-all"), "Tüm bilgileri kopyala", allText.join("\n\n"), "Tüm bilgiler");
    if (inputs.size) {
      const save = append(get(isReportEntry ? "entry-actions" : "copy-all"), "button", "Ziraat bilgilerini kaydet");
      save.type = "button";
      save.addEventListener("click", async () => {
        const changes = Object.fromEntries([...inputs].map(([key, input]) => [key, input.value.trim()])
          .filter(([key, value]) => value !== (report.ziraatAktarim?.[key] ?? "")));
        if (!Object.keys(changes).length) return;
        save.disabled = true;
        for (const input of inputs.values()) input.disabled = true;
        try {
          const saved = await saveZiraat(changes);
          if (!save.isConnected) return;
          for (const id of ["copy-all", "sections", "data", "entry-actions"]) get(id).replaceChildren();
          get("manual").hidden = true;
          render({ ...report, ziraatAktarim: saved }, saveZiraat);
          status.textContent = "Ziraat bilgileri kaydedildi.";
        } catch {
          if (save.isConnected) status.textContent = "Bilgiler kaydedilemedi. Yeniden deneyin.";
        } finally {
          save.disabled = false;
          for (const input of inputs.values()) input.disabled = false;
        }
      });
    }
    status.textContent = "";
  }

  if (!window.auth || !window.db) {
    status.textContent = "RaporanX bağlantısı kurulamadı. Sayfayı yenileyin.";
    return;
  }

  let request = 0;
  window.auth.onAuthStateChanged(async user => {
    const current = ++request;
    for (const id of ["report", "copy-all", "sections", "data", "entry-actions", "manual-text"]) get(id).replaceChildren();
    get("manual-text").value = "";
    get("manual").hidden = true;
    if (!user) {
      status.textContent = "Raporu görmek için RaporanX’e giriş yapın.";
      return;
    }
    status.textContent = "Rapor yükleniyor…";
    try {
      const ref = window.db.collection("users").doc(user.uid).collection("reports").doc(rid);
      const snapshot = await ref.get();
      let report = snapshot.data();
      if (!snapshot.exists) {
        const legacy = await window.db.collection("kullanicilar").doc(user.uid).get();
        const records = Object.values(legacy.data()?.gayrimenkul_reports ?? {});
        report = records.find(record => String(record?.rid) === rid);
      }
      if (current !== request) return;
      if (report) render(report, changes => window.db.runTransaction(async transaction => {
        const latest = await transaction.get(ref);
        if (!latest.exists && snapshot.exists) throw new Error("Rapor silinmiş.");
        const base = latest.exists ? latest.data() : report;
        const ziraatAktarim = { ...base.ziraatAktarim, ...changes };
        if (latest.exists) transaction.update(ref, { ziraatAktarim });
        else transaction.set(ref, { ...base, ziraatAktarim });
        return ziraatAktarim;
      }));
      else status.textContent = "Bu rapor hesabınızda bulunamadı.";
    } catch {
      if (current === request) status.textContent = "Rapor okunamadı. Bağlantınızı kontrol edip sayfayı yenileyin.";
    }
  });
}

if (typeof document !== "undefined") window.addEventListener("DOMContentLoaded", setup);
