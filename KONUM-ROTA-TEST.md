# Haritadan ulaşım tarifi (test dalı)

Konum ve Çevre > Ulaşım Tarifi > Haritadan Ulaşım Tarifi Oluştur.
A ve B noktaları tıklanarak veya ondalık enlem, boylam girilerek seçilir. Açık adres, UAVT ve mevcut X/Y alanlarına dokunulmaz. Hesaplanan araç güzergâhı kullanıcı tarafından düzenlenip doğrulandıktan sonra mevcut ulaşım tarifi alanına aktarılır. Normal Kaydet işlemiyle rapora yazılır. Kilitli raporda düğme kapalıdır.

## Google Maps kurulumu
- Google Cloud projesinde Maps JavaScript API, Routes API ve faturalandırma etkin olmalıdır.
- Sadece web uygulaması için, test/canlı site adreslerine HTTP referrer kısıtlamalı ve ilgili API'lerle sınırlandırılmış bir tarayıcı anahtarı oluşturun. Sunucu anahtarını kullanmayın.
- Testte anahtarı ekrandaki Google Haritalar bağlantısı alanına girin. Anahtar rapora veya yerel depoya yazılmaz. Kalıcı dağıtımda isteğe bağlı window.RAPORANX_MAPS_BROWSER_KEY değeri dağıtım yapılandırmasıyla sağlanabilir; anahtarı kaynak koduna gömmeyin.
- Kullanım kotalarını ve bütçe uyarılarını ayarlayın. Hesaplama yol haritası açılışından ayrı, yalnızca kullanıcı düğmeye bastığında gerçekleştirilir.
- Canlı kullanımdan önce sağlayıcının geçerli atıf ve raporda veri saklama koşullarını kontrol edin.

## Test
`node --test konum-rota.test.mjs` — koordinat/doğrulama, Türkçe mesafe, adımların aktarılması ve eksik veri.
Gerçek Google Maps API ve Firebase bağlantısı yetkili test anahtarıyla ve test raporuyla ayrıca doğrulanmalıdır. Anahtarsız çalışmada eski manuel ulaşım tarifi korunur. Yapay zekâ çağrısı yapılmaz; yol yönlendirme adımları şablonla biçimlendirilir.
