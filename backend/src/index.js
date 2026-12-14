// Tek Lambda, HTTP API rota anahtarina (routeKey) gore yonlendirir.
import { json, parseBody, HttpError, corsOrigin } from './lib/http.js';

const reqOrigin = (event) => event.headers?.origin || event.headers?.Origin;

function withCors(response, event) {
  if (!response?.headers) return response;
  return {
    ...response,
    headers: {
      ...response.headers,
      'Access-Control-Allow-Origin': corsOrigin(reqOrigin(event)),
    },
  };
}
import { listPosts, getPost, createPost, updatePost, deletePost, getStats } from './routes/posts.js';
import { getMe, updateMe, getUserPublic, getNotifications, markNotificationsRead, getMySupports } from './routes/users.js';
import { addComment, updateComment, deleteComment, toggleSupport, listPostSupporters } from './routes/interactions.js';
import { createUpload } from './routes/uploads.js';

const routes = {
  'GET /posts': listPosts,
  'GET /posts/{id}': getPost,
  'GET /posts/{id}/supporters': listPostSupporters,
  'POST /posts': createPost,
  'PATCH /posts/{id}': updatePost,
  'DELETE /posts/{id}': deletePost,
  'POST /posts/{id}/comments': addComment,
  'PATCH /posts/{id}/comments/{commentId}': updateComment,
  'DELETE /posts/{id}/comments/{commentId}': deleteComment,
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
  const origin = reqOrigin(event);
  const route = routes[event.routeKey];
  if (!route) return withCors(json(404, { message: 'Bulunamadı' }, origin), event);
  try {
    const body = ['POST', 'PUT', 'PATCH'].includes(event.requestContext?.http?.method) ? parseBody(event) : {};
    return withCors(await route(event, body), event);
  } catch (err) {
    if (err instanceof HttpError) return withCors(json(err.status, { message: err.message, errors: err.details }, origin), event);
    console.error('Unhandled error', { routeKey: event.routeKey, err });
    return withCors(json(500, { message: 'Beklenmeyen bir hata oluştu' }, origin), event);
  }
}
