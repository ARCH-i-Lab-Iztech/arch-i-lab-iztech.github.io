# ARCH~i Lab web sitesi

**Adres:** https://arch-i-lab.github.io

Bu depo, ARCH~i Lab'ın (İYTE Mimarlık Fakültesi) web sitesidir. Siteye eklenen her şey (üye, çalışma, haber, renk) Lab Head **Dr. Berk Ekici**'nin onayından geçtikten sonra yayınlanır.

İlk kurulum için: [KURULUM.md](KURULUM.md)

---

## Nasıl çalışıyor?

1. Siz bir dosya ekler ya da değiştirirsiniz (tarayıcıdan, GitHub'ın kendi sitesinde).
2. GitHub sizden bir **pull request** (değişiklik isteği) açmanızı ister.
3. Berk Hoca'ya bildirim gider. İnceler, **Approve** der ve **Merge pull request**'e basar.
4. Birkaç dakika içinde değişiklik sitede görünür.

Kod bilmenize gerek yok. Bütün içerik basit metin dosyalarında duruyor.

## Klasörler

| Klasör / dosya | İçindekiler |
|---|---|
| `_uyeler/` | Her üye için bir dosya |
| `_calismalar/` | Her çalışma için bir dosya (kod, yayın, proje, veri seti) |
| `_haberler/` | Her haber/duyuru için bir dosya |
| `assets/img/` | Fotoğraflar ve görseller (`uyeler/`, `calismalar/`, `haberler/`) |
| `_data/lab.yml` | Ana sayfadaki lab metinleri (Hakkında, Vizyon) |
| `_data/yontemler.yml`, `_data/konular.yml` | Beş yöntem ve on beş araştırma konusu; adları ve kısa açıklamaları |
| `_data/elemanlar.yml` | Ana sayfadaki sahnenin sekiz ölçeği (mahalle, ada, avlu, çatı, taşıyıcı, plan, cephe, duvar) ve her ölçek için panel metinleri |
| `_data/olcek_gruplari.yml` | Ölçek cetvelinin üç grubu: mahalle, bina, yapı elemanları |
| `assets/js/sahne.js` | Ana sayfadaki etkileşimli sahne |
| `_config.yml` | Renkler ve iletişim bilgileri |
| `sablonlar/` | Kopyalayıp doldurulacak hazır şablonlar |

## Çalışma eklemek

Bu en sık yapacağınız işlem. Örneğin kendi GitHub'ınıza yeni bir repo yüklediniz ve sitede görünsün istiyorsunuz:

1. Bu depoda `sablonlar/calisma.md` dosyasını açın ve içeriğini kopyalayın.
2. `_calismalar` klasörüne girin. **Add file → Create new file**'a tıklayın.
3. Dosya adı olarak kısa bir ad yazın, sonu `.md` olsun: örneğin `gunes-kirici-optimizasyonu.md`. Türkçe karakter ve boşluk kullanmayın.
4. Kopyaladığınız şablonu yapıştırın ve doldurun:
   - `tur:` → `kod`, `yayin`, `proje` ya da `veri`
   - `yayin_turu:` → yalnızca yayınlar için: `makale`, `konferans`, `kitap-bolumu`, `kitap` ya da `tez` (Çalışmalar sayfasındaki "Yayın türü" düğmeleri bunu kullanır)
   - `uyeler:` → kendi üye dosyanızın adı, `.md` olmadan (ör. `[pelin-avci]`)
   - `baglanti:` → GitHub reponuzun adresi
5. **Commit changes...** düğmesine basın. Açılan pencerede **Create a new branch...** seçili olsun ve **Propose changes**'e basın.
6. Sonraki sayfada **Create pull request**'e basın.

Bitti. Berk Hoca onaylayınca çalışma hem sizin sayfanızda hem Çalışmalar sayfasında görünür.

### Konu etiketleri (konu ve yöntem)

Ana sayfadaki **Konu × Yöntem** tablosu çalışmaları bu iki satıra göre sayar ve süzer:

- `konu:` → `gunisigi`, `konfor`, `enerji` (PV dahil), `verimlilik` (enerji verimliliği), `yenileme` (bina yenileme), `surdurulebilir` (sürdürülebilir tasarım), `mikroiklim`, `kinetik`, `uretken` (üretken yapay zekâ), `aydinlatma` (aydınlatma ve ışık ortamı), `bilissel` (bilişsel performans), `insan` (insan odaklı tasarım), `akilli` (akıllı ev ve bina sistemleri), `cfd` (hesaplamalı akışkanlar dinamiği)
- `yontem:` → `bilisimsel`, `performans`, `ogrenme` (makine öğrenimi), `optimizasyon`, `vr` (sanal gerçeklik)

Birden çok değer yazılabilir: `yontem: [ogrenme, performans]`. Tablodaki bir karta tıklanınca adres de değişir (örneğin `?yontem=ogrenme`). Bu adresi paylaşırsanız sayfa doğrudan o konuyla açılır.

Görsel eklemek isterseniz (projeler için önerilir), önce `assets/img/calismalar/` klasörüne **Add file → Upload files** ile yükleyin. Sonra çalışma dosyasında `gorsel:` satırına yolunu yazın.

## Üye eklemek ya da bilgilerini düzenlemek

- **Yeni üye:** `sablonlar/uye.md` dosyasını kopyalayın, `_uyeler/` içine `ad-soyad.md` adıyla yeni dosya açın ve doldurun. Fotoğrafı `assets/img/uyeler/` klasörüne yükleyin; kare ve en az 400×400 piksel olsun.
  - Labdaki süre isteğe bağlıdır: `baslangic: 2023` kartta "2023'ten beri" yazar. Ayrılan ya da mezun olan için `bitis: 2025` da yazın, "2023–2025" görünür. Labda bir dereceyi bitirip devam eden üye için (örneğin yüksek lisanstan sonra doktora) `kademe: doktora` yazın ve `mezun_derece: yuksek-lisans` ile `mezun_yili: 2025` satırlarını ekleyin; üyenin hem Doktora Adayları hem Mezunlar grubunda kartı olur. Boş bıraktığınız satır görünmez.
- **Çalışmalar sayfası:** Çalışmalar `tarih:` alanına göre yeniden eskiye sıralanır; yeni eklenen çalışma kendiliğinden doğru yere girer. Sayfanın üstündeki yıl çubuğunun iki ucunu sürükleyerek yıl aralığı seçilir; arama kutusu yazar, başlık, künye ve yıl içinde arar. Çubuk, çalışmaların yıllarından kendiliğinden oluşur; ayrıca bir ayar gerekmez.
- **Bilgi düzenleme:** `_uyeler/` içinde kendi dosyanızı açın ve kalem simgesine tıklayın.
- **Üye çıkarma:** Dosyayı silmek yerine `kademe:` satırını `mezun` yapabilirsiniz. Böylece kişi Mezunlar başlığı altında kalır ve çalışmaları kaybolmaz.

`kademe:` şu değerlerden birini alır: `lab-basi`, `doktora`, `yuksek-lisans`, `lisans`, `mezun`.

## İş birlikçi (eş danışman) eklemek

`sablonlar/isbirlikciler.md` dosyasını kopyalayın, `_isbirlikcileri/` klasörüne `ad-soyad.md` adıyla kaydedin ve doldurun. `sira:` küçük olan önce görünür. Kişi, İş birlikçileri sayfasında kart olarak çıkar.

## Haber ya da duyuru eklemek

`sablonlar/haber.md` şablonunu kullanın ve `_haberler/` içine tarihle başlayan bir adla kaydedin: `2026-11-17-tubitak-destegi.md` gibi.

`kategori:` şu değerlerden birini alır: `duyuru`, `yayin`, `basari`, `etkinlik`.
`one_cikan: true` yazarsanız haber, Haberler sayfasının başında büyük kartla gösterilir.

## İki dil

Sitenin sağ üstünde TR / EN düğmesi var. Dosyalarda `_tr` ile biten alanlar Türkçe, `_en` ile bitenler İngilizce metindir. İngilizce alanı boş bırakırsanız İngilizce görünümde de Türkçe metin gösterilir.

## Renkleri değiştirmek

`_config.yml` dosyasında `tema:` bölümündeki renk kodlarını değiştirin. Her satırın yanında hangi rengin nerede kullanıldığı yazıyor.

## Bir şey bozulursa

Dosyadaki bir yazım hatası (örneğin kapanmayan bir tırnak) sitenin güncellenmesini durdurabilir. Bu durumda site eski haliyle yayında kalır, bir şey silinmez. Deponun **Actions** sekmesinde kırmızı çarpı görünür. Son değişikliği geri almak için ilgili pull request'te **Revert**'e basmanız yeterli.

## Ana sayfadaki sahne

Sahne tek bir yapılı çevre üretir ve onu üç grupta sekiz ölçekte gösterir: **Mahalle** (mahalle, ada, avlu), **Bina** (çatı, taşıyıcı sistem, plan) ve **Yapı elemanları** (cephe, duvar katmanları). Bütün ölçekler aynı çevrenin parçasıdır: odak yapı odak adanın, odak ada mahallenin içindedir. Ölçek değişince görüntü değişmez, kamera hareket eder. Beş yöntem (bilişimsel tasarım, performans, makine öğrenimi, optimizasyon, VR) her ölçekte çalışır.

Sahne bir mimari pafta gibi düzenlenmiştir: sağdaki antette çizimin adı, ölçeği, yöntemler ve numaralı pozların listesi, altta ölçek cetveli bulunur. Bir ölçeğin cetvelde yazan değeri (`1/200` gibi) `_data/elemanlar.yml` içindeki `olcek:` alanından gelir. Panel metinleri de `_data/elemanlar.yml`, grup adları `_data/olcek_gruplari.yml` dosyasındadır; çizimler `assets/js/sahne.js` içinde, tarayıcıda üretilir. Sahnedeki sayılar temsilidir, gerçek bir analizin çıktısı değildir. Ziyaretçi cephede gölgeleme sistemini, pencere/duvar oranını ve cam geçirgenliğini; duvarda yalıtımı, kalınlığını ve taşıyıcıyı; çatıda PV payını, yeşil çatı payını ve panel eğimini; taşıyıcıda sistemi, kolon kesitini ve yer ivmesini değiştirebilir. Taşıyıcı ölçeğindeki deprem, her katı tek kütle sayan basit bir modelle hesaplanır ve yapı güvenliği değerlendirmesi değildir. VR yöntemi, sahneyi bir VR gözlüğünün içinden, iç mekândan gösterir. Adrese `?eleman=cati&yontem=ogrenme` eklenirse sayfa doğrudan o ölçek ve yöntemle açılır (ölçek kodları: `mahalle`, `ada`, `avlu`, `plan`, `cati`, `tasiyici`, `cephe`, `duvar`).
