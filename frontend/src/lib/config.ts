import type { CategoryId, PostType } from './types';

// NEXT_PUBLIC_* degiskenleri derleme sirasinda tarayici koduna gomulur.
const API_URL_DIRECT = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
/**
 * Dev'de /aws-api rewrite: tarayici same-origin kalir, CORS preflight olmaz.
 * (Dogrudan execute-api URL'sinde Gateway/Lambda hatalari bazen ACAO header'i dondurmez.)
 * trailingSlash: aws.ts sondaki / kirpar; next.config rewrite slash'li URL'yi API'ye slash'siz iletir.
 */
export const API_URL =
  process.env.NODE_ENV === 'development' && typeof window !== 'undefined' && API_URL_DIRECT
    ? '/aws-api'
    : API_URL_DIRECT;
export const AWS_REGION = process.env.NEXT_PUBLIC_AWS_REGION || 'eu-central-1';
export const COGNITO_CLIENT_ID = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID || '';
export const DEMO_MODE = !API_URL;

export interface Category {
  id: CategoryId;
  label: string;
  icon: string;
}

export const CATEGORIES: Category[] = [
  { id: 'evcil-hayvan', label: 'Evcil Hayvan', icon: '🐾' },
  { id: 'arac', label: 'Araç', icon: '🚗' },
  { id: 'esya', label: 'Eşya', icon: '🎒' },
  { id: 'belge', label: 'Belge / Kimlik', icon: '🪪' },
  { id: 'diger', label: 'Diğer', icon: '📦' },
];
export const categoryOf = (id: string): Category => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[4];

export const POST_TYPES: Record<PostType, string> = { kayip: 'Kayıp', bulundu: 'Bulundu' };

/** Kategoriye gore ilan formunda gosterilen ek alanlar: [anahtar, etiket] */
export const DETAIL_FIELDS: Record<CategoryId, [string, string][]> = {
  'evcil-hayvan': [['tur', 'Tür (kedi, köpek...)'], ['cins', 'Cins'], ['renk', 'Renk'], ['tasma', 'Tasma / Çip']],
  arac: [['plaka', 'Plaka'], ['marka', 'Marka'], ['model', 'Model'], ['renk', 'Renk']],
  esya: [['marka', 'Marka'], ['renk', 'Renk'], ['ayirtEdici', 'Ayırt edici özellik']],
  belge: [['belgeTuru', 'Belge türü'], ['isim', 'Üzerindeki isim (baş harfler)']],
  diger: [['ozellik', 'Özellik']],
};
export const DETAIL_LABELS: Record<string, string> = Object.fromEntries(
  Object.values(DETAIL_FIELDS).flat().map(([k, l]) => [k, l.split(' (')[0]]),
);

export const CITIES = ['Adana','Adıyaman','Afyonkarahisar','Ağrı','Aksaray','Amasya','Ankara','Antalya','Ardahan','Artvin','Aydın','Balıkesir','Bartın','Batman','Bayburt','Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli','Diyarbakır','Düzce','Edirne','Elazığ','Erzincan','Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkari','Hatay','Iğdır','Isparta','İstanbul','İzmir','Kahramanmaraş','Karabük','Karaman','Kars','Kastamonu','Kayseri','Kilis','Kırıkkale','Kırklareli','Kırşehir','Kocaeli','Konya','Kütahya','Malatya','Manisa','Mardin','Mersin','Muğla','Muş','Nevşehir','Niğde','Ordu','Osmaniye','Rize','Sakarya','Samsun','Şanlıurfa','Siirt','Sinop','Şırnak','Sivas','Tekirdağ','Tokat','Trabzon','Tunceli','Uşak','Van','Yalova','Yozgat','Zonguldak'];
