# Haritadan ulaşım tarifi (test dalı)
Konum ve Çevre > Ulaşım Tarifi > Haritadan Ulaşım Tarifi Oluştur.
- A ve B noktaları haritadan seçilir veya ondalık enlem, boylam olarak girilir.
- Başlangıç adı, açık adres, UAVT ve mevcut X/Y alanları dış servise gönderilmez. Sadece iki koordinat, rota ayarları ve kişisel API anahtarı gönderilir.
- Harita Leaflet ve OpenStreetMap; sürüş güzergâhı HeiGIT openrouteservice v2 güncel URL üzerinden alınır. Harita olmasa bile elle koordinat girilebilir.
- Koordinatların paylaşılmasına izin verilmiyorsa veya kişisel veri içeriyorsa eski manuel ulaşım tarifi kullanılmalıdır. Kota, ağ ve API anahtarı hataları mevcut metni değiştirmez.
- Kullanıcının elle kontrol edip onayladığı metin, kaynak/lisans notuyla birlikte mevcut ulaşım alanına aktarılır. Normal Kaydet işlemiyle rapora yazılır; kilitli raporlarda çalışmaz. Kaynak notu yalnızca otomatik güzergâha aittir.
## Kurulum ve test
1. https://account.heigit.org/ üzerinden ücretsiz Standard API anahtarı alın. Anahtarı chat, GitHub veya Firebase'e göndermeyin; test ekranındaki parola alanına girin. Anahtar rapora, yerel depoya veya GitHub'a yazılmaz; pencere kapatılınca temizlenir.
2. İlk testleri herkese açık iki yerle yapın; sonuçları saha bilginizle karşılaştırın.
3. `node --test konum-rota.test.mjs` ile doğrulama, GeoJSON ayrıştırması, Türkçe taslak, CC BY-SA kaynak notu ve hata davranışlarını kontrol edin.
4. Canlı kullanımda sağlayıcı şartlarını, kişisel veri ve lisans yükümlülüklerini, kullanıcının kişisel anahtarını kullanmasını ve harita döşeme politikalarını doğrulayın. Ortak servis anahtarı istenirse sunucu tarafında kimlik doğrulamalı ve kota kontrollü bağlantı gerekir; ortak anahtar frontend koduna gömülmemelidir.
5. Gerçek ağ bağlantısı, harita çizimi ve Firebase kayıt akışı canlıya alınmadan önce test edilmelidir. Harita döşemeleri için OpenStreetMap Tile Usage Policy geçerlidir; yoğun kullanımda uygun harita sağlayıcısı seçilmelidir.
