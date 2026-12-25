import type { StudioProduct } from '../types/studio';

export const BRAND_CONFIG = {
  name: 'Müfit Hoca ile Matematik',
  tagline: 'Dijital Stüdyo',
  handle: '@mufithocailematematik',
  instagramUrl: 'https://www.instagram.com/mufithocailematematik',
  curriculumLabel: 'Türkiye Yüzyılı Maarif Modeli • 5–11. Sınıf',
};

/**
 * YENİ UYGULAMA VEYA ÜRÜN EKLEME ALANI
 * İleride geliştirdiğiniz herhangi bir web uygulaması, hesaplayıcı, oyun veya dijital ürünü
 * aşağıdaki diziye yeni bir nesne ekleyerek anında sitede yayınlayabilirsiniz.
 */
export const STUDIO_PRODUCTS: StudioProduct[] = [
  {
    id: 'tymm-5-sinif-etkinlik-portali',
    title: '5. Sınıf İnteraktif Matematik Etkinlik Portalı',
    subtitle: 'MEB Türkiye Yüzyılı Maarif Modeli • 32 Canlı Simülatör & Atölye',
    description:
      '7 temayı kapsayan 8 Destekleme ve 24 Zenginleştirme etkinliği; canlı simülatörler, KaTeX formül motoru, 3200 puanlık ilerleme sistemi ve bireysel gelişim karnesi.',
    category: 'Uygulama',
    status: 'active',
    badge: 'Yayında • %100 Ücretsiz',
    accentColor: '#0F766E',
    highlights: [
      '32 canlı simülatör ve atölye (8 Destekleme + 24 Zenginleştirme)',
      '7 Maarif Modeli teması & ders kitabı sayfa eşleşmesi',
      'Öğrenci profili & Gelişim Raporu / Dijital Karne çıktısı',
    ],
    actionLabel: 'Portalı Başlat',
    href: 'https://script.google.com/macros/s/AKfycbwKDBhCjX8C-FVMvjmHjBnrBed6LvoymMCYT7fcAEfO6u1ddym-I8Y0RQsekXsaNK7h/exec',
    allowModalPreview: true,
  },
  {
    id: 'tymm-6-sinif-etkinlik-portali',
    title: '6. Sınıf İnteraktif Matematik Etkinlik Portalı',
    subtitle: 'MEB Türkiye Yüzyılı Maarif Modeli • 23 Canlı Simülatör & Atölye',
    description:
      '6. sınıf müfredatına özel 13 Destekleme ve 10 Zenginleştirme etkinliği; tüm cihazlarda canlı çalışan etkileşimli simülatörler ve bireysel gelişim karnesi.',
    category: 'Uygulama',
    status: 'active',
    badge: 'Yayında • %100 Ücretsiz',
    accentColor: '#0284C7',
    highlights: [
      '23 canlı simülatör ve atölye (13 Destekleme + 10 Zenginleştirme)',
      'MEB Türkiye Yüzyılı Maarif Modeli 6. sınıf uyumlu',
      'Bireysel gelişim karnesi, dijital rapor & tüm cihazlarda canlı',
    ],
    actionLabel: 'Portalı Başlat',
    href: 'https://script.google.com/macros/s/AKfycbwKPgXBt585CX5Dn1TUlOoH8BkwWWxpQifyWzG1OUcZKAtg8Bc59hgR5xfsZBMZcQclmw/exec',
    allowModalPreview: true,
  },
  {
    id: 'tymm-7-sinif-etkinlik-portali',
    title: '7. Sınıf İnteraktif Matematik Etkinlik Portalı',
    subtitle: 'MEB Türkiye Yüzyılı Maarif Modeli • 24 Canlı Simülatör & Atölye',
    description:
      'Tam Sayılar & Cebir Terazisi, Açı & Çember Stüdyosu dahil 12 Destekleme + 12 Zenginleştirme etkinliği; Google Cloud ve WhatsApp karne entegrasyonlu web uygulaması.',
    category: 'Uygulama',
    status: 'active',
    badge: 'Yayında • %100 Ücretsiz',
    accentColor: '#1D4ED8',
    highlights: [
      '24 canlı simülatör & atölye (12 Destekleme + 12 Zenginleştirme)',
      'Tam Sayılar & Cebir Terazisi, Açı & Çember Stüdyosu',
      'Google Cloud & WhatsApp karne entegrasyonu, reklamsız & tüm cihazlarda canlı',
    ],
    actionLabel: 'Portalı Başlat',
    href: 'https://script.google.com/macros/s/AKfycby-3P9vbGTMfJd2zyoZukrFcdH0OkSe1UVakEKLy3exyOorrq3k6-DXUgEDG4xlBLfZXA/exec',
    allowModalPreview: true,
  },
  {
    id: 'geometri-pergel-cetvel-studyosu',
    title: 'Türkçe Geometri & Pergel–Cetvel Stüdyosu',
    subtitle: 'Etkileşimli Pergel, Cetvel, Açıölçer, Gönye ve Kesişim Yakalama Aracı',
    description:
      'Sıfırdan geliştirilmiş %100 Türkçe geometri çizim laboratuvarı: cm ölçekli cetvel, 45°–45°–90° ve 30°–60°–90° gönye, yay ve çember çizen pergel, döndürülebilir/ölçeklenebilir açıölçer, kesişim yakalama ve soru görseli ekleme.',
    category: 'Araç',
    status: 'active',
    badge: 'Yeni • %100 Türkçe',
    accentColor: '#D94E34',
    highlights: [
      'Türkçe Pergel, Cetvel (cm), Açıölçer (0°–180°), Gönye (30°/45°/60°/90°) ve Kalem',
      'Gerçek kesişim noktalarına, cetvel ve gönye kenarlarına otomatik mıknatıslanma',
      'Soru fotoğrafı yükleme, koyu tahta modu ve PNG / tek dosya HTML çıktısı',
    ],
    actionLabel: 'Stüdyoyu Aç',
    href: 'apps/araclar/geometri_studyo.html',
    openInPlayer: true,
    allowModalPreview: true,
  },
  {
    id: 'kati-cisim-acinim-studyosu',
    title: '3B Katı Cisim & Açınım Stüdyosu',
    subtitle: 'Etkileşimli 3B Döndürme, Canlı Katlama–Açınım ve Alan–Hacim Laboratuvarı',
    description:
      'Küp (3 farklı açınım), dikdörtgenler prizması, üçgen ve altıgen prizma, kare piramit, dik dairesel silindir ve koniyi 360° döndürün; tek sürgüyle 2B açınımına açıp kapatın ve renkli formüllerle yüzey alanı–hacim ilişkisini canlı keşfedin.',
    category: 'Araç',
    status: 'active',
    badge: 'Yeni • 3B İnteraktif',
    accentColor: '#0F766E',
    highlights: [
      '7 katı cisim: Küp (3 açınım), Prizmalar, Kare Piramit, Silindir ve Koni',
      'Gerçek 3B menteşe katlama animasyonu + Piramit ve Konide Gizli Dik Üçgen (Pisagor)',
      'Şeffaf X-Ray, Koyu Tahta modu, yüze tıklayarak alan vurgulama ve tek dosya çevrimdışı HTML',
    ],
    actionLabel: '3B Stüdyoyu Aç',
    href: 'apps/araclar/kati_cisim_studyo.html',
    openInPlayer: true,
    allowModalPreview: true,
  },
  {
    id: 'calisma-kagidi-ureteci',
    title: 'QR Kodlu Sonsuz Çalışma Kağıdı Üreteci',
    subtitle: 'A4 Yazdırılabilir PDF • 16 Konu, A/B Çift Form & Otomatik Cevap Anahtarı',
    description:
      '5–11. sınıf müfredatından seçtiğiniz konuda tek tıkla sonsuz yeni soru, A/B çift grup sınav formu ve ayrı sayfa cevap anahtarı oluşturun. Kağıt köşesindeki QR kod, öğrencileri doğrudan konunun canlı animasyonuna yönlendirir.',
    category: 'Araç',
    status: 'active',
    badge: 'Yeni • Öğretmen Aracı',
    accentColor: '#1D4ED8',
    highlights: [
      '16 müfredat konusu (5–11. sınıf) • Kolay / Orta / Zor seviye & tek soru yenileme',
      'Kopya önleyen A & B Grubu çift form + ayrı sayfada düzenli cevap anahtarı',
      'Gerçek taranabilir SVG QR kod (konu animasyonu linki) & kusursuz A4 PDF yazdırma',
    ],
    actionLabel: 'Üreteci Aç',
    href: 'apps/araclar/calisma_kagidi_ureteci.html',
    openInPlayer: true,
    allowModalPreview: true,
  },
  {
    id: 'gunun-meydan-okumasi',
    title: 'Günün Matematik Meydan Okuması',
    subtitle: 'Wordle Tarzı Günlük Eşitlik + Görsel Geometri Sorusu & Hikaye Kartı',
    description:
      'Her gün 00:00’da herkes için otomatik yenilenen 8 haneli işlem önceliği bulmacası ve görsel mantık/geometri sorusu. Günlük serini koru, cevabı gizleyen WhatsApp özetini kopyala veya 1080×1920 Instagram Hikaye kartını indir!',
    category: 'Oyun',
    status: 'active',
    badge: 'Yeni • Her Gün Yeni Soru',
    accentColor: '#D94E34',
    highlights: [
      '6 denemede 8 haneli eşitliği bul (işlem önceliği kontrolü + yeşil/sarı ipucu sistemi)',
      'Her güne özel 6 farklı görsel geometri, alan, örüntü ve sayı piramidi sorusu',
      'Günlük seri takibi, sınırsız pratik modu & 1080×1920 Instagram Hikaye PNG paylaşım kartı',
    ],
    actionLabel: 'Bugünü Çöz',
    href: 'apps/araclar/gunun_meydan_okumasi.html',
    openInPlayer: true,
    allowModalPreview: true,
  },
  {
    id: 'ogretmen-arac-kutusu',
    title: 'Akıllı Tahta Öğretmen Araç Kutusu',
    subtitle: 'Sınıf Çarkı, Sınav Zamanlayıcı & QR Kodlu Ödev Linki (?liste) Oluşturucu',
    description:
      'Sınıf içinde akıllı tahtadan tek tıkla açılan üçlü öğretmen yardımcısı: liste kaydedebilen sesli Sınıf Çarkı, son 10 saniye ses uyarılı tam ekran Sınav Zamanlayıcı ve 138 konudan tek link + QR kodlu Ders Akışı / Ödev Oluşturucu.',
    category: 'Araç',
    status: 'active',
    badge: 'Yeni • Akıllı Tahta',
    accentColor: '#B45309',
    highlights: [
      'Sınıf Çarkı: Sınıf listesi kaydetme, 1–30 numara üretme, tekrarsız seçim & konfeti',
      'Sınav & Etkinlik Zamanlayıcı: Dev dijital sayaç, son 10 sn uyarı sesi, zil & koyu tahta',
      'Ders Akışı (?liste=...): 138 konudan ödev paketi + WhatsApp linki + canlı QR kod',
    ],
    actionLabel: 'Araç Kutusunu Aç',
    href: 'apps/araclar/ogretmen_arac_kutusu.html',
    openInPlayer: true,
    allowModalPreview: true,
  },
  {
    id: 'carpanga-oyunu',
    title: 'Çarpanga Oyunu',
    subtitle: 'Çarpma Temelli Zeka ve Strateji Oyunu • 1–2 Oyuncu',
    description:
      '1–9 arası rakamların çarpımıyla 6×6 oyun tahtasında yatay, dikey veya çapraz 3 kutuyu art arda ele geçirmeye dayalı strateji oyunu. Düello, yapay zeka (4 seviye), 30 saniyelik meydan okuma ve adım adım eğitim modu içerir.',
    category: 'Oyun',
    status: 'active',
    badge: 'Yeni • Etkileşimli Oyun',
    accentColor: '#3296DC',
    highlights: [
      'Düello (2 Kişilik), Bilgisayara Karşı (Basit–Uzman AI) ve 30 sn Süreli Mod',
      'Olası Hamleler, Tehlikeli Hamleler ve Hamle Öner strateji ipuçları',
      'TR / EN dil seçimi, masa döndürme modu, ses efektleri ve tam ekran',
    ],
    actionLabel: 'Oyunu Aç',
    href: 'carpanga/',
    openInPlayer: true,
    allowModalPreview: true,
    inlineEmbedHeight: 760,
  },
  {
    id: 'yeni-uygulama-ve-urunler',
    title: 'Yeni Uygulamalar & Dijital Ürünler',
    subtitle: 'Üst Sınıf Portalları, Sınav Araçları ve Eğitim Paketleri',
    description:
      'Sıradaki sınıf portalları, LGS/TYT hesaplayıcıları, dinamik geometri araçları ve öğretmenler için dijital ders kaynaklarının yayınlanacağı vitrin alanı.',
    category: 'Dijital Ürün',
    status: 'coming-soon',
    badge: 'Yakında',
    accentColor: '#D94E34',
    highlights: [
      '8–11. sınıf dijital etkinlik portalları',
      'LGS / TYT sınav araçları ve özel web uygulamaları',
      'Öğretmen ve öğrencilere özel dijital kaynaklar',
    ],
    actionLabel: 'Çok Yakında',
  },
];
