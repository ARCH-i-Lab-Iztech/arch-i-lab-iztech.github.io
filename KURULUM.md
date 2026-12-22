# ARCH~i Lab web sitesi: ilk kurulum

Bu adımlar bir kez yapılır. Sitenin adresi **https://arch-i-lab.github.io** olacak.
Adımların çoğunu `arch-i-lab` hesabının sahibi (Berk Hoca) yapmalı, çünkü ayarlar yönetici yetkisi istiyor.

## 1. Depoyu (repository) açın

1. github.com/arch-i-lab sayfasında **New repository**'ye tıklayın.
2. Repository name: **`arch-i-lab.github.io`**. Ad tam olarak böyle olmalı; site adresini bu ad belirliyor.
3. **Public** seçin. GitHub Pages ve onay kuralları ücretsiz planda yalnızca açık depolarda çalışıyor.
4. "Add a README file" seçeneğini işaretlemeyin. **Create repository**'ye tıklayın.

## 2. Dosyaları yükleyin

1. Bilgisayarınızda indirdiğiniz zip'i açın.
2. Yeni deponun sayfasında **uploading an existing file** bağlantısına tıklayın.
3. Zip'ten çıkan **klasörün içindekilerin tamamını** (klasörün kendisini değil) seçip sayfaya sürükleyin. Klasör yapısı korunur.
4. Alttaki **Commit changes** düğmesine basın.

Yüklemeden sonra deponun ana sayfasında `_config.yml`, `_uyeler`, `assets` gibi öğeler görünmeli. Bunlar `arch-i-lab-site` gibi bir alt klasörün içinde kaldıysa dosyaları kökten yeniden yükleyin.

## 3. Siteyi yayına alın

1. Depoda **Settings → Pages**'e girin.
2. Build and deployment altında Source: **Deploy from a branch**, Branch: **main**, klasör: **/ (root)**. **Save**'e basın.
3. Birkaç dakika sonra site https://arch-i-lab.github.io adresinde açılır. İlerlemeyi deponun **Actions** sekmesinde görebilirsiniz.

## 4. Onay sahibini belirleyin (CODEOWNERS)

1. Depoda `CODEOWNERS` dosyasını açın ve kalem simgesine tıklayın.
2. `@BERK-HOCA-GITHUB-KULLANICI-ADI` yazan yere Berk Hoca'nın GitHub kullanıcı adını yazın, başındaki `@` kalsın.
3. **Commit changes**'e basın.

Bundan sonra her değişiklik isteğinde Berk Hoca'dan otomatik olarak inceleme istenir.

## 5. Onay kuralını açın

Bu adım üyelerin onaysız yayın yapmasını engeller.

1. Depoda **Settings → Branches → Add branch protection rule**'a girin. Ekranda "Add classic branch protection rule" yazıyorsa onu seçin.
2. Branch name pattern: `main`
3. Şunları işaretleyin:
   - **Require a pull request before merging**
     - **Require approvals**: 1
     - **Require review from Code Owners**
4. **Create**'e basın.

Bu kural Berk Hoca'nın kendi değişikliklerini engellemez; yönetici olarak doğrudan kaydedebilir. Onun da onay sürecinden geçmesini isterseniz **Do not allow bypassing the above settings** seçeneğini işaretleyin. Ama o zaman kendi değişikliğini başka birinin onaylaması gerekir.

## 6. Üyeleri ekleyin

1. **github.com/arch-i-lab → People → Invite member** ile her üyeyi GitHub kullanıcı adıyla davet edin.
2. Depoda **Settings → Collaborators and teams** (veya Manage access) bölümünden üyelere **Write** yetkisi verin. Kolay yol: **Teams**'te "uyeler" adlı bir takım açıp üyeleri oraya ekleyin ve takıma bu depoda Write yetkisi verin.

Write yetkisi üyelerin değişiklik önermesine izin verir. 5. adımdaki kural sayesinde bu değişiklikler Berk Hoca onaylamadan siteye geçmez.

> `arch-i-lab` bir organizasyon değil de kişisel hesap olarak açıldıysa "People" ve "Teams" sekmeleri görünmez. O durumda üyeleri deponun **Settings → Collaborators** bölümünden eklersiniz; onay akışı aynı şekilde çalışır.

## 7. İletişim bilgilerini tamamlayın

`_config.yml` dosyasındaki `eposta:` satırına lab'ın e-posta adresini yazın. Boş bırakılırsa alt bilgide gösterilmez.

## Alan adı (ileride)

İYTE'den bir alt alan adı (ör. archilab.iyte.edu.tr) alınırsa, **Settings → Pages → Custom domain** kısmına yazılır. Bilgi işlem biriminin bu adı `arch-i-lab.github.io` adresine yönlendiren bir CNAME kaydı açması gerekir. Sitede başka bir şey değişmez.
