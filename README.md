# Gören Duyan Yok Mu?

Kaybolan evcil hayvanlar, araçlar, eşyalar ve belgeler için ilan platformu. Kullanıcılar ilan verir, diğerleri **destek olur** (yayılmasına yardım eder), **yorum yazar** veya yer bilgisiyle **“Gördüm!” ihbarında** bulunur. İlan sahibi bildirim alır, kavuşunca ilanı “bulundu” olarak kapatır. Arayüz LinkedIn düzenine benzer: üstte gezinme çubuğu, solda profil kartı ve kategoriler, ortada akış, sağda istatistik ve bilgi paneli.

```
goren-duyan-yok-mu/
├── backend/                 AWS SAM (sunucusuz backend)
│   ├── template.yaml        Altyapının tamamı (DynamoDB, Cognito, S3, CloudFront, API Gateway, Lambda)
│   ├── samconfig.toml       Kurulum ayarları (bölge: eu-central-1 Frankfurt)
│   ├── src/index.js         Lambda yönlendiricisi
│   ├── src/routes/          posts, users, interactions (yorum/destek), uploads
│   ├── src/triggers/        Cognito kayıt sonrası profil oluşturma
│   └── test/                Birim testleri (npm test)
├── frontend/                Next.js (App Router) + TypeScript + Tailwind CSS arayüzü
│   └── src/
│       ├── app/             Rotalar: /, /ilan, /profil, /kullanici, /bildirimler, /giris, /kayit
│       ├── components/      Arayüz bileşenleri (ui/ altında küçük yapı taşları, pages/ altında sayfa içerikleri)
│       ├── context/         AuthContext (oturum + desteklediğim ilanlar)
│       └── lib/             types.ts · config.ts · utils.ts · api/ (aws.ts gerçek backend, mock.ts demo modu, cognito.ts)
└── scripts/deploy-frontend.sh
```

## 1. Hemen deneyin (AWS'siz demo modu)

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```

`.env.local` dosyası yoksa uygulama **demo modunda** çalışır: örnek ilanlar gelir, veriler tarayıcıda saklanır, herhangi bir e-posta + 8 karakterli şifre ile giriş yapılabilir.

## 2. AWS'ye kurulum

### Gereksinimler
- AWS hesabı ve yapılandırılmış AWS CLI (`aws configure`)
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- Node.js 20+

### Adım 1 — Backend'i kurun
```bash
cd backend
npm install
sam build
sam deploy --guided     # ilk sefer; sonraki kurulumlarda sadece: sam build && sam deploy
```
Kurulum bitince çıktıda `ApiUrl`, `UserPoolClientId`, `WebUrl` gibi değerler görünür.

### Adım 2 — Frontend'i yayınlayın
```bash
./scripts/deploy-frontend.sh goren-duyan-yok-mu-prod eu-central-1
```
Betik, stack çıktılarını okuyup `.env.production` dosyasını (`NEXT_PUBLIC_*` değişkenleri) yazar, Next.js'i statik olarak derler (`frontend/out/`), S3'e yükler ve CloudFront önbelleğini temizler. İlk çalıştırmada `backend` yığınını yeniden dağıtmanız gerekir (`sam build && sam deploy`): `/ilan/` gibi yolları `index.html` dosyasına çeviren bir CloudFront Function eklendi. Sonunda sitenin adresini (`https://xxxx.cloudfront.net`) yazdırır.

### Adım 3 — Güvenliği sıkılaştırın (canlıya çıkmadan önce)
`samconfig.toml` içinde `AllowedOrigin="*"` değerini sitenizin adresiyle değiştirin (ör. `https://xxxx.cloudfront.net` veya kendi alan adınız) ve `sam deploy` yapın.

### Kendi alan adınız (isteğe bağlı)
Route 53'te alan adı + ACM sertifikası (**us-east-1** bölgesinde) oluşturup `WebDistribution`'a `Aliases` ve `ViewerCertificate` ekleyin.

### E-posta gönderimi
Cognito varsayılan olarak günde ~50 doğrulama e-postası gönderebilir. Canlı kullanımda Cognito'yu **Amazon SES** ile yapılandırın.

## 3. Mimari

```
Tarayıcı ──► CloudFront ──► S3 (Next.js statik çıktısı)
   │
   ├──► Cognito (kayıt / giriş, JWT)
   ├──► API Gateway HTTP API ──(JWT yetkilendirici)──► Lambda (Node.js 24) ──► DynamoDB
   └──► S3 (imzalı POST ile doğrudan fotoğraf yükleme) ──► CloudFront (fotoğraf sunumu)
```

| Kaynak | Ad | Not |
|---|---|---|
| DynamoDB | `gdym-<stage>-main` | Tek tablo, isteğe göre ödeme, PITR yedekleme, TTL açık, silinmeye karşı `Retain` |
| Cognito | `gdym-<stage>-users` | E-posta ile giriş, kodla doğrulama |
| S3 | `gdym-<stage>-media-<hesap>` | İlan fotoğrafları, herkese kapalı, yalnızca CloudFront okur, 5 MB sınırı |
| S3 | `gdym-<stage>-web-<hesap>` | Frontend dosyaları (`next build` → `out/`) |
| Lambda | `ApiFunction`, `PostConfirmationFunction` | arm64, X-Ray izleme açık |

### DynamoDB veri modeli (tek tablo)

| Varlık | PK | SK | GSI |
|---|---|---|---|
| Kullanıcı | `USER#<sub>` | `PROFILE` | |
| İlan | `POST#<id>` | `META` | GSI1: `FEED` / `<tarih>#<id>` (genel akış) · GSI2: `CAT#<kategori>` / `<tarih>#<id>` · GSI3: `USER#<sub>` / `POST#<tarih>` |
| Yorum / Gördüm ihbarı | `POST#<id>` | `COMMENT#<tarih>#<id>` | |
| Destek (ilan tarafı) | `POST#<id>` | `SUPPORT#<sub>` | |
| Destek (kullanıcı tarafı) | `USER#<sub>` | `SUPPORT#<postId>` | |
| Bildirim | `USER#<sub>` | `NOTIF#<tarih>#<id>` | 90 gün sonra TTL ile silinir |
| İstatistik | `STATS` | `GLOBAL` | |

**İlan alanları:** `type` (kayip/bulundu), `category` (evcil-hayvan, arac, esya, belge, diger), `title`, `description`, `city`, `district`, `location`, `eventDate`, `reward`, `contactPhone`, `images[]`, `details{}` (tür, cins, plaka, marka…), `status` (aktif/cozuldu), `supportCount`, `commentCount`, `sightingCount`.

### API uç noktaları

| Yöntem | Yol | Giriş | Açıklama |
|---|---|---|---|
| GET | `/posts?category=&type=&city=&status=&q=&cursor=` | – | Akış, filtre ve arama |
| GET | `/posts/{id}` | – | İlan + yorumlar |
| POST | `/posts` | ✔ | İlan oluştur |
| PATCH | `/posts/{id}` | ✔ sahibi | Düzenle / “bulundu” olarak kapat |
| DELETE | `/posts/{id}` | ✔ sahibi | Sil (yorumlarla birlikte) |
| POST | `/posts/{id}/comments` | ✔ | Yorum veya `type: "gordum"` ihbarı |
| POST | `/posts/{id}/support` | ✔ | Destek ol / geri al |
| GET | `/users/{id}` | – | Herkese açık profil + ilanları |
| GET / PUT | `/me` | ✔ | Kendi profilim |
| GET | `/me/supports` | ✔ | Desteklediğim ilanlar |
| GET | `/me/notifications` · POST `/me/notifications/read` | ✔ | Bildirimler |
| POST | `/uploads` | ✔ | Fotoğraf yükleme için imzalı S3 formu |
| GET | `/stats` | – | Aktif / çözülen / toplam ilan sayısı |

## 4. Maliyet (yaklaşık)
Her şey kullanım kadar ödemeli. Düşük trafikte AWS ücretsiz katmanı içinde kalır; aylık birkaç bin aktif kullanıcıda genellikle birkaç dolar seviyesindedir. Fiyatlar değişebilir; AWS Pricing Calculator ile kontrol edin.

## 5. Sonraki adımlar için öneriler
- **Arama:** Şu an başlık/açıklama içinde basit arama var. Büyüdükçe Amazon OpenSearch Serverless eklenebilir.
- **Harita:** `location` alanına koordinat eklenip Amazon Location Service ile harita görünümü yapılabilir.
- **Anlık bildirim:** DynamoDB Stream (açık durumda) + Lambda + SNS/SES ile e-posta/SMS bildirimi.
- **Moderasyon:** Amazon Rekognition ile uygunsuz fotoğraf filtresi; ilan şikâyet butonu.
- **Profil adı güncellemesi:** Eski ilanlardaki yazar adı kopyalanmış (denormalize) durumda; Stream ile toplu güncellenebilir.

## 6. Frontend notları (Next.js)
- **Statik dışa aktarım:** `next.config.ts` içinde `output: 'export'` var; uygulama tamamen tarayıcıda çalışır (Cognito ve API Gateway'e doğrudan bağlanır), sunucu gerekmez. Yerelde derlemeyi denemek için `npm run build && npm start` (`out/` klasörünü sunar).
- **Adresler:** Statik barındırmada bilinmeyen `id` değerleri için sayfa önceden üretilemediğinden ilan ve kullanıcı sayfaları sorgu parametresiyle açılır: `/ilan/?id=…`, `/kullanici/?id=…`. Vercel veya AWS Amplify gibi bir Next.js sunucusuna geçerseniz `next.config.ts`'deki `output: 'export'` satırını kaldırıp bu iki sayfayı `app/(main)/ilan/[id]/page.tsx` ve `app/(main)/kullanici/[id]/page.tsx` olarak dinamik rotaya çevirebilirsiniz (`postHref` / `userHref` yardımcıları `src/lib/utils.ts` içinde).
- **Ortam değişkenleri:** `VITE_*` yerine `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_AWS_REGION`, `NEXT_PUBLIC_COGNITO_CLIENT_ID` (`frontend/.env.example`).
- **Tailwind CSS v4:** Tasarım renkleri ve kırılma noktaları `src/app/globals.css` içindeki `@theme` bloğunda; bileşenler yardımcı sınıflarla yazıldı, ayrı CSS dosyası yok.
- **Tip kontrolü:** `npm run typecheck`
