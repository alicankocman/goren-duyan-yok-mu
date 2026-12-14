// DEMO modu: AWS kurulmadan arayuzu denemek icin tarayici hafizasinda (localStorage) calisan sahte backend.
// API sozlesmesi aws.ts ile birebir aynidir.
import {
  ApiError,
  type Api,
  type AppNotification,
  type Post,
  type PostComment,
  type Profile,
  type Session,
} from '../types';

interface DB {
  users: Record<string, Profile>;
  posts: Post[];
  comments: PostComment[];
  supports: Record<string, string[]>;
  notifications: Record<string, AppNotification[]>;
}

const DB_KEY = 'gdym.demo.db';
const SESSION_KEY = 'gdym.demo.session';
const delay = (ms = 150) => new Promise<void>((r) => setTimeout(r, ms));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const trLower = (s: string) => (s || '').toLocaleLowerCase('tr-TR');
const byNewest = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);

function seed(): DB {
  const mk = (id: string, name: string, email: string, headline: string, city: string, hours: number): Profile => ({
    id, name, email, headline, city, bio: '', avatar: '', cover: '', createdAt: ago(hours),
  });
  const users: Record<string, Profile> = {
    u1: mk('u1', 'Ayşe Yılmaz', 'ayse@ornek.com', "Pamuk'un annesi · Kadıköy", 'İstanbul', 900),
    u2: mk('u2', 'Mehmet Demir', 'mehmet@ornek.com', 'Taksici · Çankaya', 'Ankara', 800),
    u3: mk('u3', 'Zeynep Kaya', 'zeynep@ornek.com', 'Öğrenci · Bornova', 'İzmir', 700),
    u4: mk('u4', 'Can Öztürk', 'can@ornek.com', 'Gönüllü hayvansever', 'İstanbul', 600),
  };
  type PostSeed = Pick<Post, 'type' | 'category' | 'title' | 'description' | 'city'> & Partial<Post>;
  const P = (id: string, a: string, h: number, x: PostSeed): Post => ({
    id, authorId: a, authorName: users[a].name, authorHeadline: users[a].headline, authorAvatar: '',
    images: [], details: {}, status: 'aktif', commentCount: 0, supportCount: 0, sightingCount: 0,
    createdAt: ago(h), updatedAt: ago(h), ...x,
  });
  const posts: Post[] = [
    P('p1', 'u1', 3, { type: 'kayip', category: 'evcil-hayvan', title: 'Beyaz Van kedimiz Pamuk kayıp!', description: 'Dün akşam saat 21:00 civarı Moda sahilinde kayboldu. Bir gözü mavi bir gözü yeşil, kırmızı tasması var. Çok ürkek, lütfen yaklaşırken dikkatli olun. Gören duyan olursa lütfen haber verin 🙏', city: 'İstanbul', district: 'Kadıköy', location: 'Moda Sahili, çay bahçesi civarı', eventDate: ago(20).slice(0, 10), reward: 2000, details: { tur: 'Kedi', cins: 'Van', renk: 'Beyaz', tasma: 'Kırmızı tasma, çipli' }, supportCount: 48, commentCount: 2, sightingCount: 1 }),
    P('p2', 'u2', 9, { type: 'kayip', category: 'arac', title: 'Gri Fiat Egea çalındı - 06 ABC 123', description: 'Sabah evden çıktığımda aracım yerinde yoktu. Emniyete bildirdim. Arka tamponda çizik ve arka camda "Bebek var" yazısı var. Görenler lütfen yorum yazsın veya 155\'i arasın.', city: 'Ankara', district: 'Çankaya', location: 'Ayrancı, Hoşdere Cd.', eventDate: ago(12).slice(0, 10), details: { plaka: '06 ABC 123', marka: 'Fiat', model: 'Egea 2021', renk: 'Gri' }, supportCount: 112, commentCount: 1 }),
    P('p3', 'u3', 26, { type: 'bulundu', category: 'belge', title: 'Bornova metroda cüzdan buldum', description: 'İçinde kimlik ve öğrenci kartı olan kahverengi bir cüzdan buldum. Sahibi kimlikteki baş harfleri ve cüzdanın içindekileri doğru söylerse teslim edeceğim.', city: 'İzmir', district: 'Bornova', location: 'Bornova metro istasyonu', eventDate: ago(30).slice(0, 10), details: { belgeTuru: 'Kimlik + öğrenci kartı', isim: 'E.Ş.' }, supportCount: 23 }),
    P('p4', 'u4', 50, { type: 'kayip', category: 'evcil-hayvan', title: 'Golden köpeğimiz Max kayboldu', description: 'Belgrad Ormanı yürüyüşünde tasmasından kurtulup kaçtı. 3 yaşında, çok sosyal ve insan canlısı. İsmine tepki veriyor. Çipi var.', city: 'İstanbul', district: 'Sarıyer', location: 'Belgrad Ormanı, Neşet Suyu girişi', eventDate: ago(55).slice(0, 10), reward: 5000, details: { tur: 'Köpek', cins: 'Golden Retriever', renk: 'Sarı', tasma: 'Mavi göğüs tasması' }, status: 'cozuldu', resolvedAt: ago(5), supportCount: 210 }),
    P('p5', 'u1', 72, { type: 'kayip', category: 'esya', title: 'Siyah sırt çantası - içinde laptop var', description: "Marmaray'da Üsküdar - Ayrılık Çeşmesi arasında unuttum. İçinde iş bilgisayarım ve notlarım var, benim için çok önemli.", city: 'İstanbul', district: 'Üsküdar', location: 'Marmaray', eventDate: ago(75).slice(0, 10), reward: 1000, details: { marka: 'Samsonite', renk: 'Siyah', ayirtEdici: 'Fermuarında sarı kurdele' }, supportCount: 17 }),
  ];
  const cm = (id: string, postId: string, type: PostComment['type'], text: string, a: string, h: number, location?: string): PostComment => ({
    id, postId, type, text, location, authorId: a, authorName: users[a].name, authorHeadline: users[a].headline, createdAt: ago(h),
  });
  const comments: PostComment[] = [
    cm('c1', 'p1', 'gordum', "Bu sabah 07:30 gibi Moda Parkı'nın arkasındaki apartman bahçesinde beyaz bir kedi gördüm, kırmızı tasması vardı!", 'u4', 2, 'Moda Parkı arkası'),
    cm('c2', 'p1', 'yorum', 'Paylaştım, umarım en kısa sürede bulunur.', 'u3', 1),
    cm('c3', 'p2', 'yorum', 'Kızılay tarafındaki gruplarda da paylaştım geçmiş olsun.', 'u4', 8),
  ];
  return {
    users,
    posts,
    comments,
    supports: { u2: ['p1', 'p4'], u3: ['p1', 'p2'], u4: ['p1', 'p2', 'p3'], u1: ['p2'] },
    notifications: {},
  };
}

const load = (): DB => {
  try {
    return (JSON.parse(localStorage.getItem(DB_KEY) || 'null') as DB | null) || seed();
  } catch {
    return seed();
  }
};
const save = (db: DB) => {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    /* kota */
  }
};
const session = (): Session | null => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as Session | null;
  } catch {
    return null;
  }
};
const err = (status: number, message: string, errors?: Record<string, string>) => new ApiError(message, { status, errors });
function me() {
  const s = session();
  if (!s) throw err(401, 'Lütfen giriş yapın');
  return s.user;
}
const blankProfile = (id: string, name: string, email: string): Profile => ({
  id, name, email, headline: '', city: '', bio: '', avatar: '', cover: '', createdAt: new Date().toISOString(),
});

function validate(b: Partial<Post>, partial = false) {
  const errors: Record<string, string> = {};
  if (!partial || b.title !== undefined) if (!b.title || b.title.trim().length < 5) errors.title = 'Başlık en az 5 karakter olmalı';
  if (!partial || b.description !== undefined) if (!b.description?.trim()) errors.description = 'Açıklama gerekli';
  if (!partial || b.city !== undefined) if (!b.city) errors.city = 'Şehir gerekli';
  if (Object.keys(errors).length) throw err(422, 'Lütfen alanları kontrol edin', errors);
}

export const mockApi: Api = {
  auth: {
    async signUp({ email, password, name }) {
      await delay();
      if (!password || password.length < 8) throw new Error('Şifre en az 8 karakter olmalı.');
      const db = load();
      const id = uid();
      db.users[id] = blankProfile(id, name, email);
      save(db);
      return { needsConfirmation: false };
    },
    async confirm() {},
    async resendCode() {},
    async forgotPassword() {},
    async confirmForgotPassword() {},
    async signIn({ email }) {
      await delay();
      const db = load();
      let u = Object.values(db.users).find((x) => x.email === email);
      if (!u) {
        const id = uid();
        u = db.users[id] = blankProfile(id, email.split('@')[0], email);
        save(db);
      }
      const s: Session = { user: { id: u.id, email: u.email || email, name: u.name } };
      localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      return s;
    },
    signOut() {
      localStorage.removeItem(SESSION_KEY);
    },
    async getSession() {
      return session();
    },
  },

  async listPosts({ category, type, city, status, q, limit = 10, cursor } = {}) {
    await delay();
    const db = load();
    let items = [...db.posts].sort(byNewest);
    if (category) items = items.filter((p) => p.category === category);
    if (type) items = items.filter((p) => p.type === type);
    if (city) items = items.filter((p) => p.city === city);
    if (status) items = items.filter((p) => p.status === status);
    if (q) {
      const t = trLower(q);
      items = items.filter((p) =>
        trLower([p.title, p.description, p.city, p.district, p.location, ...Object.values(p.details || {})].join(' ')).includes(t),
      );
    }
    const start = cursor ? Number(cursor) : 0;
    const page = items.slice(start, start + Number(limit));
    return { items: page, nextCursor: start + page.length < items.length ? String(start + page.length) : null };
  },
  async getPost(id) {
    await delay();
    const db = load();
    const post = db.posts.find((p) => p.id === id);
    if (!post) throw err(404, 'İlan bulunamadı');
    return { post, comments: db.comments.filter((c) => c.postId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) };
  },
  async createPost(data) {
    await delay(300);
    const u = me();
    validate(data);
    const db = load();
    const prof = db.users[u.id] || u;
    const ts = new Date().toISOString();
    const post: Post = {
      ...data,
      id: uid(),
      reward: data.reward ? Number(data.reward) : undefined,
      images: data.images || [],
      details: data.details || {},
      status: 'aktif',
      authorId: u.id,
      authorName: prof.name,
      authorHeadline: 'headline' in prof ? prof.headline : '',
      authorAvatar: 'avatar' in prof ? prof.avatar : '',
      commentCount: 0,
      supportCount: 0,
      sightingCount: 0,
      createdAt: ts,
      updatedAt: ts,
    };
    db.posts.push(post);
    save(db);
    return { post };
  },
  async updatePost(id, data) {
    await delay();
    const u = me();
    validate(data, true);
    const db = load();
    const p = db.posts.find((x) => x.id === id);
    if (!p) throw err(404, 'İlan bulunamadı');
    if (p.authorId !== u.id) throw err(403, 'Bu ilanı düzenleme yetkiniz yok');
    Object.assign(p, data, { updatedAt: new Date().toISOString() });
    if (data.status === 'cozuldu') p.resolvedAt = p.updatedAt;
    save(db);
    return { post: p };
  },
  async deletePost(id) {
    await delay();
    const u = me();
    const db = load();
    const p = db.posts.find((x) => x.id === id);
    if (!p) throw err(404, 'İlan bulunamadı');
    if (p.authorId !== u.id) throw err(403, 'Bu ilanı silme yetkiniz yok');
    db.posts = db.posts.filter((x) => x.id !== id);
    db.comments = db.comments.filter((c) => c.postId !== id);
    save(db);
    return null;
  },
  async addComment(id, body) {
    const { text, type = 'yorum', location, commentId } = body as {
      text: string;
      type?: PostComment['type'];
      location?: string;
      commentId?: string;
    };
    await delay();
    const u = me();
    if (commentId) return mockApi.updateComment(id, commentId, { text, location });
    if (!text?.trim()) throw err(422, 'Yorum boş olamaz');
    const db = load();
    const p = db.posts.find((x) => x.id === id);
    if (!p) throw err(404, 'İlan bulunamadı');
    const prof = db.users[u.id] || blankProfile(u.id, u.name, u.email);
    const comment: PostComment = {
      id: uid(), postId: id, type, text: text.trim(), location,
      authorId: u.id, authorName: prof.name, authorHeadline: prof.headline, authorAvatar: prof.avatar,
      createdAt: new Date().toISOString(),
    };
    db.comments.push(comment);
    p.commentCount = (p.commentCount || 0) + 1;
    if (type === 'gordum') p.sightingCount = (p.sightingCount || 0) + 1;
    if (p.authorId !== u.id) {
      (db.notifications[p.authorId] ||= []).unshift({
        id: uid(), kind: type === 'gordum' ? 'sighting' : 'comment', postId: id, postTitle: p.title,
        actorId: u.id, actorName: prof.name, preview: text.slice(0, 140), read: false, createdAt: comment.createdAt,
      });
    }
    save(db);
    return { comment };
  },
  async updateComment(postId, commentId, { text, location }) {
    await delay();
    const u = me();
    if (!text?.trim()) throw err(422, 'Yorum boş olamaz');
    const db = load();
    const c = db.comments.find((x) => x.id === commentId && x.postId === postId);
    if (!c) throw err(404, 'Yorum bulunamadı');
    if (c.authorId !== u.id) throw err(403, 'Bu yorumu düzenleme yetkiniz yok');
    c.text = text.trim();
    if (c.type === 'gordum' && location !== undefined) c.location = location;
    c.editedAt = new Date().toISOString();
    save(db);
    return { comment: c };
  },
  async deleteComment(postId, commentId) {
    await delay();
    const u = me();
    const db = load();
    const p = db.posts.find((x) => x.id === postId);
    const c = db.comments.find((x) => x.id === commentId && x.postId === postId);
    if (!p || !c) throw err(404, 'Yorum bulunamadı');
    if (c.authorId !== u.id && p.authorId !== u.id) throw err(403, 'Bu yorumu silme yetkiniz yok');
    db.comments = db.comments.filter((x) => x.id !== commentId);
    p.commentCount = Math.max(0, (p.commentCount || 0) - 1);
    if (c.type === 'gordum') p.sightingCount = Math.max(0, (p.sightingCount || 0) - 1);
    save(db);
    return {
      id: commentId,
      type: c.type,
      commentCount: p.commentCount,
      sightingCount: p.sightingCount || 0,
    };
  },
  async toggleSupport(id) {
    await delay(80);
    const u = me();
    const db = load();
    const p = db.posts.find((x) => x.id === id);
    if (!p) throw err(404, 'İlan bulunamadı');
    const list = (db.supports[u.id] ||= []);
    const i = list.indexOf(id);
    if (i >= 0) {
      list.splice(i, 1);
      p.supportCount = Math.max(0, p.supportCount - 1);
    } else {
      list.push(id);
      p.supportCount += 1;
    }
    save(db);
    return { supported: i < 0, supportCount: p.supportCount };
  },
  async getMySupports() {
    const u = me();
    return { postIds: load().supports[u.id] || [] };
  },
  async getPostSupporters(postId, params = {}) {
    await delay(100);
    const db = load();
    if (!db.posts.some((p) => p.id === postId)) throw err(404, 'İlan bulunamadı');
    const items = Object.entries(db.supports)
      .filter(([, ids]) => ids.includes(postId))
      .map(([userId]) => {
        const prof = db.users[userId];
        return {
          id: userId,
          name: prof?.name || 'Kullanıcı',
          headline: prof?.headline,
          avatar: prof?.avatar,
          supportedAt: prof?.createdAt || ago(1),
        };
      })
      .sort((a, b) => b.supportedAt.localeCompare(a.supportedAt));
    const q = (params.q || '').trim().toLocaleLowerCase('tr-TR');
    const filtered = q
      ? items.filter(
          (i) =>
            i.name.toLocaleLowerCase('tr-TR').includes(q) ||
            (i.headline || '').toLocaleLowerCase('tr-TR').includes(q),
        )
      : items;
    const limit = Math.min(50, params.limit ?? 20);
    const start = params.cursor ? parseInt(params.cursor, 10) || 0 : 0;
    const page = filtered.slice(start, start + limit);
    return {
      items: page,
      nextCursor: start + limit < filtered.length ? String(start + limit) : null,
      total: q ? filtered.length : undefined,
    };
  },
  async getMe() {
    await delay();
    const u = me();
    const db = load();
    const profile = db.users[u.id] || blankProfile(u.id, u.name, u.email);
    return { profile, posts: db.posts.filter((p) => p.authorId === u.id).sort(byNewest) };
  },
  async updateMe(data) {
    await delay();
    const u = me();
    const db = load();
    const next: Profile = { ...(db.users[u.id] || blankProfile(u.id, u.name, u.email)), ...data };
    db.users[u.id] = next;
    db.posts.forEach((p) => {
      if (p.authorId === u.id) {
        p.authorName = next.name;
        p.authorHeadline = next.headline;
        p.authorAvatar = next.avatar;
      }
    });
    save(db);
    return { profile: next };
  },
  async getUser(id) {
    await delay();
    const db = load();
    const u = db.users[id];
    if (!u) throw err(404, 'Kullanıcı bulunamadı');
    const { email: _email, ...pub } = u;
    return { profile: pub, posts: db.posts.filter((p) => p.authorId === id).sort(byNewest) };
  },
  async getNotifications() {
    const u = me();
    const items = load().notifications[u.id] || [];
    return { items, unread: items.filter((n) => !n.read).length };
  },
  async markNotificationsRead() {
    const u = me();
    const db = load();
    (db.notifications[u.id] || []).forEach((n) => {
      n.read = true;
    });
    save(db);
    return {};
  },
  async getStats() {
    const ps = load().posts;
    return { total: ps.length, active: ps.filter((p) => p.status === 'aktif').length, resolved: ps.filter((p) => p.status === 'cozuldu').length };
  },
  async uploadImage(file) {
    if (file.size > 5 * 1024 * 1024) throw new Error('Fotoğraf en fazla 5 MB olabilir');
    // Demo'da fotografi kucultup data URL olarak saklar
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = img.width * scale;
    c.height = img.height * scale;
    c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.75);
  },
};
