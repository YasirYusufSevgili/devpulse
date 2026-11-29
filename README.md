# DevPulse — Geliştirici Odaklı Kişisel Gelişim ve Proje Takip Platformu

DevPulse; geliştiricilerin günlük çalışma rutinlerini, yazılım projelerini, algoritma pratiklerini ve odak oturumlarını tek bir karanlık temalı merkezde yönetmesini sağlayan veri odaklı bir çalışma alanıdır.

## Özellikler

- **Kimlik Doğrulama ve Onboarding (`/login`, `/register`, `/onboarding`):** Supabase Auth ile e-posta/şifre kaydı, middleware tabanlı rota koruması ve kayıt sonrası otomatik `profiles` oluşturma.
- **Ana Kontrol Paneli (`/dashboard`):**
  - Bugün çalışılan dakika / günlük hedef ilerlemesi, aktif proje sayısı, kesintisiz çalışma serisi (streak) ve toplam teknik log sayısı.
  - Son 90 günlük aktivite yoğunluğunu gösteren GitHub tarzı **Isı Haritası (Heatmap)**.
  - Çalışma günlükleri ve odak oturumlarından beslenen **Kategori Dağılımı Grafiği** (Pasta & Çubuk görünüm).
  - Son güncellenen 3 aktif projenin ilerleme çubuklu önizlemesi.
- **Projeler ve Görev Yönetimi (`/projects`, `/projects/[id]`):**
  - Proje ekleme, düzenleme, silme, teknoloji etiketleri ve GitHub depo bağlantısı.
  - Görev ekleme, önceliklendirme (`low` / `medium` / `high`), tamamlama ve silme.
  - PostgreSQL tetikleyicisi ile görev durumu değiştikçe `projects.progress_percent` alanının otomatik güncellenmesi.
- **Teknik Çalışma ve Algoritma Günlüğü (`/logs`):**
  - Kategori, ilişkili proje, süre, Markdown destekli notlar ve sözdizimi vurgulu (`prism-react-renderer`) kod parçacıkları.
  - Kategoriye, projeye ve anahtar kelimeye göre anlık arama ve filtreleme.
- **Odak Zamanlayıcı (`/focus` + Kalıcı Kenar Çubuğu Widget'ı):**
  - 25 dk Pomodoro, 50 dk Derin Çalışma ve özel süre seçenekleri.
  - Oturum öncesi proje seçimi ve tamamlandığında `focus_sessions` tablosuna otomatik kayıt.
- **Tam RLS İzolasyonu:** Tüm Supabase tabloları Row Level Security (RLS) kuralları ile korunur; her kullanıcı yalnızca kendi verisini okuyup yazabilir.

## Teknoloji Yığını

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **Grafikler & UI:** Recharts, Lucide React, React Markdown (`remark-gfm`), Prism React Renderer
- **Backend & Veritabanı:** Supabase (PostgreSQL + Supabase Auth + `@supabase/ssr`)

## Kurulum

### 1. Bağımlılıkları Yükleyin

```bash
npm install
```

### 2. Supabase Veritabanını Hazırlayın

1. [Supabase](https://supabase.com/) üzerinde yeni bir proje oluşturun.
2. **SQL Editor** bölümünü açıp [`supabase/schema.sql`](./supabase/schema.sql) dosyasının içeriğini çalıştırın.
   - Bu betik `profiles`, `projects`, `tasks`, `study_logs`, `focus_sessions` tablolarını, indeksleri, RLS politikalarını ve otomatik tetikleyicileri oluşturur.

### 3. Ortam Değişkenlerini Tanımlayın

```bash
cp .env.local.example .env.local
```

`.env.local` dosyasına Supabase projenizin **Project URL** ve **Anon Public Key** değerlerini girin:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 4. Geliştirme Sunucusunu Başlatın

```bash
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.

---

## Mobil Uygulama (React Native / Expo Go)

`mobile/` klasöründe aynı Supabase arka ucunu paylaşan yerel (native) iOS ve Android uygulaması bulunur.

### 1. Ortam Değişkenlerini Hazırlayın

```bash
cd mobile
cp .env.example .env
```

`mobile/.env` dosyasına `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` değerlerinizi girin.

### 2. Bağımlılıkları Yükleyin ve Expo'yu Başlatın

```bash
npm install
npx expo start
```

Telefonunuza **Expo Go** uygulamasını yükleyip terminaldeki QR kodu okutarak iOS veya Android cihazınızda doğrudan çalıştırabilirsiniz.
