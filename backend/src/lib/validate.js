import { HttpError } from './http.js';

export const POST_TYPES = ['kayip', 'bulundu'];            // Kaybettim / Buldum
export const CATEGORIES = ['evcil-hayvan', 'arac', 'esya', 'belge', 'diger'];
export const STATUSES = ['aktif', 'cozuldu'];
export const COMMENT_TYPES = ['yorum', 'gordum'];         // Normal yorum / "Gördüm!" ihbari

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);

export function validatePostInput(b, { partial = false } = {}) {
  const errors = {};
  const out = {};

  const req = (field, val, msg) => {
    if (val === undefined || val === '' || val === null) {
      if (!partial) errors[field] = msg;
      return false;
    }
    return true;
  };

  if (req('type', b.type, 'İlan türü gerekli')) {
    if (!POST_TYPES.includes(b.type)) errors.type = 'Geçersiz ilan türü'; else out.type = b.type;
  }
  if (req('category', b.category, 'Kategori gerekli')) {
    if (!CATEGORIES.includes(b.category)) errors.category = 'Geçersiz kategori'; else out.category = b.category;
  }
  const title = str(b.title, 120);
  if (req('title', title, 'Başlık gerekli')) {
    if (title.length < 5) errors.title = 'Başlık en az 5 karakter olmalı'; else out.title = title;
  }
  const description = str(b.description, 3000);
  if (req('description', description, 'Açıklama gerekli')) out.description = description;
  const city = str(b.city, 40);
  if (req('city', city, 'Şehir gerekli')) out.city = city;

  if (b.district !== undefined) out.district = str(b.district, 60);
  if (b.location !== undefined) out.location = str(b.location, 200);
  if (b.eventDate !== undefined) {
    if (b.eventDate && Number.isNaN(Date.parse(b.eventDate))) errors.eventDate = 'Geçersiz tarih';
    else out.eventDate = b.eventDate || undefined;
  }
  if (b.reward !== undefined) {
    const r = Number(b.reward);
    if (b.reward !== '' && b.reward !== null && (!Number.isFinite(r) || r < 0 || r > 10_000_000)) errors.reward = 'Geçersiz ödül';
    else out.reward = b.reward === '' || b.reward === null ? undefined : Math.round(r);
  }
  if (b.contactPhone !== undefined) {
    const p = str(b.contactPhone, 20);
    if (p && !/^[0-9+()\s-]{7,20}$/.test(p)) errors.contactPhone = 'Geçersiz telefon';
    else out.contactPhone = p || undefined;
  }
  if (b.images !== undefined) {
    if (!Array.isArray(b.images) || b.images.length > 6) errors.images = 'En fazla 6 fotoğraf';
    else {
      const base = process.env.MEDIA_BASE_URL;
      const imgs = b.images.filter((u) => typeof u === 'string' && (!base || u.startsWith(base)));
      out.images = imgs;
    }
  }
  if (b.details !== undefined) {
    // Kategoriye ozel serbest alanlar: tur, cins, renk, plaka, marka, model vb.
    if (typeof b.details !== 'object' || Array.isArray(b.details)) errors.details = 'Geçersiz detaylar';
    else {
      out.details = {};
      for (const [k, v] of Object.entries(b.details).slice(0, 15)) {
        const kk = str(k, 30); const vv = str(String(v ?? ''), 100);
        if (kk && vv) out.details[kk] = vv;
      }
    }
  }
  if (partial && b.status !== undefined) {
    if (!STATUSES.includes(b.status)) errors.status = 'Geçersiz durum'; else out.status = b.status;
  }

  if (Object.keys(errors).length) throw new HttpError(422, 'Lütfen alanları kontrol edin', errors);
  return out;
}

export function validateComment(b) {
  const text = str(b.text, 1000);
  const type = COMMENT_TYPES.includes(b.type) ? b.type : 'yorum';
  if (!text) throw new HttpError(422, 'Yorum boş olamaz', { text: 'Yorum boş olamaz' });
  return { text, type, location: str(b.location, 200) || undefined };
}

export function validateCommentUpdate(b, { type = 'yorum' } = {}) {
  const text = str(b.text, 1000);
  if (!text) throw new HttpError(422, 'Yorum boş olamaz', { text: 'Yorum boş olamaz' });
  const out = { text };
  if (type === 'gordum' && b.location !== undefined) {
    out.location = str(b.location, 200) || undefined;
  }
  return out;
}

export function validateProfile(b) {
  const out = {};
  if (b.name !== undefined) {
    const n = str(b.name, 60);
    if (!n || n.length < 2) throw new HttpError(422, 'İsim en az 2 karakter olmalı', { name: 'Geçersiz isim' });
    out.name = n;
  }
  if (b.headline !== undefined) out.headline = str(b.headline, 120);
  if (b.city !== undefined) out.city = str(b.city, 40);
  if (b.bio !== undefined) out.bio = str(b.bio, 500);
  if (b.avatar !== undefined) out.avatar = str(b.avatar, 2048);
  if (b.cover !== undefined) out.cover = str(b.cover, 2048);
  if (b.phone !== undefined) out.phone = str(b.phone, 20);
  return out;
}
