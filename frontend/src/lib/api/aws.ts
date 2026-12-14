// Gercek AWS backend istemcisi (API Gateway + Lambda)
import { API_URL } from '../config';
import { ApiError, type Api } from '../types';
import { cognito } from './cognito';

async function request<T>(method: string, path: string, body?: unknown, { auth = false } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const session = await cognito.getSession();
  if (session?.idToken) headers.Authorization = `Bearer ${session.idToken}`;
  else if (auth) throw new ApiError('Lütfen giriş yapın', { status: 401 });

  // trailingSlash: Next / Link bazen sondaki / ekler; API Gateway exact path ister
  const url = (() => {
    let u = API_URL + path;
    u = u.replace(/\/+(?=\?)/, '');
    const q = u.indexOf('?');
    if (q === -1) return u.replace(/\/+$/, '');
    return u.slice(0, q).replace(/\/+$/, '') + u.slice(q);
  })();
  const res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (res.status === 204) return null as T;
  const data = (await res.json().catch(() => ({}))) as { message?: string; errors?: Record<string, string> };
  if (!res.ok) throw new ApiError(data.message || 'Bir hata oluştu', { status: res.status, errors: data.errors });
  return data as T;
}

const qs = (o: object): string => {
  const entries = Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null);
  const s = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
  return s ? `?${s}` : '';
};

export const awsApi: Api = {
  auth: cognito,
  listPosts: (params = {}) => request('GET', `/posts${qs(params)}`),
  getPost: (id) => request('GET', `/posts/${id}`),
  createPost: (data) => request('POST', '/posts', data, { auth: true }),
  updatePost: (id, data) => request('PATCH', `/posts/${id}`, data, { auth: true }),
  deletePost: (id) => request('DELETE', `/posts/${id}`, undefined, { auth: true }),
  addComment: (id, data) => request('POST', `/posts/${id}/comments`, data, { auth: true }),
  /** Mevcut API rotasi: POST /comments + commentId (PATCH gateway'de ayri rota gerektirir). */
  updateComment: (postId, commentId, data) =>
    request('POST', `/posts/${postId}/comments`, { commentId, ...data }, { auth: true }),
  deleteComment: (postId, commentId) =>
    request('POST', `/posts/${postId}/comments`, { commentId, delete: true }, { auth: true }),
  toggleSupport: (id) => request('POST', `/posts/${id}/support`, {}, { auth: true }),
  getPostSupporters: (id, params = {}) => request('GET', `/posts/${id}/supporters${qs(params)}`),
  getMySupports: () => request('GET', '/me/supports', undefined, { auth: true }),
  getMe: () => request('GET', '/me', undefined, { auth: true }),
  updateMe: (data) => request('PUT', '/me', data, { auth: true }),
  getUser: (id) => request('GET', `/users/${id}`),
  getNotifications: () => request('GET', '/me/notifications', undefined, { auth: true }),
  markNotificationsRead: () => request('POST', '/me/notifications/read', {}, { auth: true }),
  getStats: () => request('GET', '/stats'),

  /** Fotografi imzali form ile dogrudan S3'e yukler, herkese acik URL'yi dondurur */
  async uploadImage(file) {
    const { url, fields, publicUrl, maxBytes } = await request<{
      url: string;
      fields: Record<string, string>;
      publicUrl: string;
      maxBytes: number;
    }>('POST', '/uploads', { contentType: file.type }, { auth: true });
    if (file.size > maxBytes) throw new Error('Fotoğraf en fazla 5 MB olabilir');
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    form.append('file', file);
    const res = await fetch(url, { method: 'POST', body: form });
    if (!res.ok) throw new Error('Fotoğraf yüklenemedi');
    return publicUrl;
  },
};
