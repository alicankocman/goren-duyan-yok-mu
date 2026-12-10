// Tek Lambda, HTTP API rota anahtarina (routeKey) gore yonlendirir.
import { json, parseBody, HttpError } from './lib/http.js';
import { listPosts, getPost, createPost, updatePost, deletePost, getStats } from './routes/posts.js';
import { getMe, updateMe, getUserPublic, getNotifications, markNotificationsRead, getMySupports } from './routes/users.js';
import { addComment, toggleSupport } from './routes/interactions.js';
import { createUpload } from './routes/uploads.js';

const routes = {
  'GET /posts': listPosts,
  'GET /posts/{id}': getPost,
  'POST /posts': createPost,
  'PATCH /posts/{id}': updatePost,
  'DELETE /posts/{id}': deletePost,
  'POST /posts/{id}/comments': addComment,
  'POST /posts/{id}/support': toggleSupport,
  'GET /stats': getStats,
  'GET /users/{id}': getUserPublic,
  'GET /me': getMe,
  'PUT /me': updateMe,
  'GET /me/supports': getMySupports,
  'GET /me/notifications': getNotifications,
  'POST /me/notifications/read': markNotificationsRead,
  'POST /uploads': createUpload,
};

export async function handler(event) {
  const route = routes[event.routeKey];
  if (!route) return json(404, { message: 'Bulunamadı' });
  try {
    const body = ['POST', 'PUT', 'PATCH'].includes(event.requestContext?.http?.method) ? parseBody(event) : {};
    return await route(event, body);
  } catch (err) {
    if (err instanceof HttpError) return json(err.status, { message: err.message, errors: err.details });
    console.error('Unhandled error', { routeKey: event.routeKey, err });
    return json(500, { message: 'Beklenmeyen bir hata oluştu' });
  }
}
