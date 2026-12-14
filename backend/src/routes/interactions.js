import { BatchGetCommand, GetCommand, PutCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE, keys, now, newId, clean } from '../lib/db.js';
import { ok, created, HttpError, requireUser, encodeCursor, decodeCursor } from '../lib/http.js';
import { validateComment, validateCommentUpdate } from '../lib/validate.js';
import { getProfile } from './users.js';

const NOTIF_TTL_DAYS = 90;

async function notify(toUserId, data) {
  const ts = now();
  const nid = newId();
  await ddb.send(new PutCommand({
    TableName: TABLE,
    Item: {
      ...keys.notif(toUserId, ts, nid), entity: 'Notification',
      id: nid, read: false, createdAt: ts, ...data,
      ttl: Math.floor(Date.now() / 1000) + NOTIF_TTL_DAYS * 86400,
    },
  }));
}

async function findCommentOnPost(postId, commentId) {
  let lastKey;
  do {
    const res = await ddb.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :p)',
      ExpressionAttributeValues: { ':pk': `POST#${postId}`, ':p': 'COMMENT#' },
      ExclusiveStartKey: lastKey,
    }));
    const hit = (res.Items || []).find((i) => i.id === commentId);
    if (hit) return hit;
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);
  return null;
}

async function saveCommentUpdate(user, postId, commentId, body) {
  const existing = await findCommentOnPost(postId, commentId);
  if (!existing) throw new HttpError(404, 'Yorum bulunamadı');
  if (existing.authorId !== user.id) throw new HttpError(403, 'Bu yorumu düzenleme yetkiniz yok');

  const data = validateCommentUpdate(body, { type: existing.type });
  const editedAt = now();
  const names = { '#text': 'text' };
  const values = { ':text': data.text, ':ea': editedAt };
  let updateExpression = 'SET #text = :text, editedAt = :ea';
  if (existing.type === 'gordum' && data.location !== undefined) {
    names['#loc'] = 'location';
    values[':loc'] = data.location;
    updateExpression += ', #loc = :loc';
  }

  const { Attributes } = await ddb.send(new UpdateCommand({
    TableName: TABLE,
    Key: { PK: existing.PK, SK: existing.SK },
    UpdateExpression: updateExpression,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
    ReturnValues: 'ALL_NEW',
  }));

  return ok({ comment: clean(Attributes) });
}

async function removeComment(user, postId, commentId) {
  const existing = await findCommentOnPost(postId, commentId);
  if (!existing) throw new HttpError(404, 'Yorum bulunamadı');

  const { Item: postMeta } = await ddb.send(new GetCommand({
    TableName: TABLE, Key: keys.post(postId), ProjectionExpression: 'authorId',
  }));
  const ownsComment = existing.authorId === user.id;
  const ownsPost = postMeta?.authorId === user.id;
  if (!ownsComment && !ownsPost) throw new HttpError(403, 'Bu yorumu silme yetkiniz yok');

  const decSighting = existing.type === 'gordum';
  try {
    await ddb.send(new TransactWriteCommand({
      TransactItems: [
        {
          Delete: {
            TableName: TABLE,
            Key: { PK: existing.PK, SK: existing.SK },
            ConditionExpression: 'attribute_exists(PK)',
          },
        },
        {
          Update: {
            TableName: TABLE, Key: keys.post(postId),
            UpdateExpression: 'ADD commentCount :neg' + (decSighting ? ', sightingCount :neg' : ''),
            ConditionExpression: 'attribute_exists(PK)',
            ExpressionAttributeValues: { ':neg': -1 },
          },
        },
      ],
    }));
  } catch (e) {
    if (e.name === 'TransactionCanceledException') throw new HttpError(409, 'Yorum silinemedi, lütfen tekrar deneyin');
    throw e;
  }

  const { Item: post } = await ddb.send(new GetCommand({
    TableName: TABLE, Key: keys.post(postId), ProjectionExpression: 'commentCount, sightingCount',
  }));
  return ok({
    id: commentId,
    type: existing.type,
    commentCount: Math.max(0, post?.commentCount || 0),
    sightingCount: Math.max(0, post?.sightingCount || 0),
  });
}

// POST /posts/{id}/comments   yeni | düzenle { commentId, text } | sil { commentId, delete: true }
export async function addComment(event, body) {
  const user = requireUser(event);
  const postId = event.pathParameters.id;
  if (body?.commentId) {
    if (body.delete === true) return removeComment(user, postId, body.commentId);
    return saveCommentUpdate(user, postId, body.commentId, body);
  }

  const data = validateComment(body);
  const profile = await getProfile(user);
  const ts = now();
  const cid = newId();
  const comment = {
    id: cid, postId, ...data,
    authorId: user.id, authorName: profile.name, authorAvatar: profile.avatar, authorHeadline: profile.headline,
    createdAt: ts,
  };

  try {
    await ddb.send(new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: TABLE, Item: { ...keys.comment(postId, ts, cid), entity: 'Comment', ...comment } } },
        {
          Update: {
            TableName: TABLE, Key: keys.post(postId),
            UpdateExpression: 'ADD commentCount :one' + (data.type === 'gordum' ? ', sightingCount :one' : ''),
            ConditionExpression: 'attribute_exists(PK)',
            ExpressionAttributeValues: { ':one': 1 },
          },
        },
      ],
    }));
  } catch (e) {
    if (e.name === 'TransactionCanceledException') throw new HttpError(404, 'İlan bulunamadı');
    throw e;
  }

  const { Item: post } = await ddb.send(new GetCommand({ TableName: TABLE, Key: keys.post(postId), ProjectionExpression: 'authorId, title' }));
  if (post && post.authorId !== user.id) {
    await notify(post.authorId, {
      kind: data.type === 'gordum' ? 'sighting' : 'comment',
      postId, postTitle: post.title,
      actorId: user.id, actorName: profile.name, actorAvatar: profile.avatar,
      preview: data.text.slice(0, 140),
    }).catch((e) => console.error('notify failed', e));
  }
  return created({ comment });
}

// PATCH /posts/{id}/comments/{commentId}   { text, location? }
export async function updateComment(event, body) {
  const user = requireUser(event);
  return saveCommentUpdate(user, event.pathParameters.id, event.pathParameters.commentId, body);
}

// DELETE /posts/{id}/comments/{commentId}
export async function deleteComment(event) {
  const user = requireUser(event);
  return removeComment(user, event.pathParameters.id, event.pathParameters.commentId);
}

// POST /posts/{id}/support   -> "Destek ol" (paylasarak yayilmasina yardim et) ac/kapat
export async function toggleSupport(event) {
  const user = requireUser(event);
  const postId = event.pathParameters.id;

  const { Item: existing } = await ddb.send(new GetCommand({ TableName: TABLE, Key: keys.postSupport(postId, user.id) }));
  const supporting = !existing;
  const ts = now();

  try {
    await ddb.send(new TransactWriteCommand({
      TransactItems: supporting
        ? [
            { Put: { TableName: TABLE, Item: { ...keys.postSupport(postId, user.id), entity: 'Support', userId: user.id, createdAt: ts }, ConditionExpression: 'attribute_not_exists(PK)' } },
            { Put: { TableName: TABLE, Item: { ...keys.userSupport(user.id, postId), entity: 'Support', postId, createdAt: ts } } },
            { Update: { TableName: TABLE, Key: keys.post(postId), UpdateExpression: 'ADD supportCount :d', ConditionExpression: 'attribute_exists(PK)', ExpressionAttributeValues: { ':d': 1 } } },
          ]
        : [
            { Delete: { TableName: TABLE, Key: keys.postSupport(postId, user.id), ConditionExpression: 'attribute_exists(PK)' } },
            { Delete: { TableName: TABLE, Key: keys.userSupport(user.id, postId) } },
            { Update: { TableName: TABLE, Key: keys.post(postId), UpdateExpression: 'ADD supportCount :d', ConditionExpression: 'attribute_exists(PK)', ExpressionAttributeValues: { ':d': -1 } } },
          ],
    }));
  } catch (e) {
    if (e.name === 'TransactionCanceledException') throw new HttpError(409, 'İşlem tamamlanamadı, lütfen tekrar deneyin');
    throw e;
  }

  const { Item: post } = await ddb.send(new GetCommand({ TableName: TABLE, Key: keys.post(postId), ProjectionExpression: 'supportCount' }));
  return ok({ supported: supporting, supportCount: Math.max(0, post?.supportCount || 0) });
}

const trLower = (s) => (s || '').toLocaleLowerCase('tr-TR');
const SUPPORTERS_SEARCH_MAX = 500;

async function enrichSupporters(supports) {
  const sorted = [...supports].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const userIds = [...new Set(sorted.map((s) => s.userId).filter(Boolean))];
  const profiles = new Map();

  for (let i = 0; i < userIds.length; i += 100) {
    const chunk = userIds.slice(i, i + 100);
    const bg = await ddb.send(new BatchGetCommand({
      RequestItems: {
        [TABLE]: {
          Keys: chunk.map((id) => keys.user(id)),
          ProjectionExpression: 'id, #n, headline, avatar',
          ExpressionAttributeNames: { '#n': 'name' },
        },
      },
    }));
    for (const item of bg.Responses?.[TABLE] || []) {
      const p = clean(item);
      profiles.set(p.id, p);
    }
  }

  return sorted.map((s) => {
    const p = profiles.get(s.userId);
    return {
      id: s.userId,
      name: p?.name || 'Kullanıcı',
      headline: p?.headline || '',
      avatar: p?.avatar || '',
      supportedAt: s.createdAt,
    };
  });
}

async function loadAllPostSupports(postId) {
  const supports = [];
  let lastKey;
  do {
    const res = await ddb.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :p)',
      ExpressionAttributeValues: { ':pk': `POST#${postId}`, ':p': 'SUPPORT#' },
      ExclusiveStartKey: lastKey,
    }));
    supports.push(...(res.Items || []));
    lastKey = res.LastEvaluatedKey;
  } while (lastKey && supports.length < SUPPORTERS_SEARCH_MAX);
  return supports;
}

// GET /posts/{id}/supporters?limit=20&cursor=...&q=...
export async function listPostSupporters(event) {
  const postId = event.pathParameters.id;
  const { Item: meta } = await ddb.send(new GetCommand({ TableName: TABLE, Key: keys.post(postId) }));
  if (!meta) throw new HttpError(404, 'İlan bulunamadı');

  const rawLimit = parseInt(event.queryStringParameters?.limit || '20', 10);
  const limit = Math.min(50, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 20));
  const q = trLower(event.queryStringParameters?.q || '').trim();
  const cursorRaw = decodeCursor(event.queryStringParameters?.cursor);

  if (q) {
    const qNorm = q;
    let offset = 0;
    if (cursorRaw && typeof cursorRaw === 'object' && cursorRaw.searchOffset != null) {
      if (cursorRaw.q !== qNorm) throw new HttpError(400, 'Arama değişti, listeyi yenileyin');
      offset = Number(cursorRaw.searchOffset) || 0;
    }
    const supports = await loadAllPostSupports(postId);
    let items = await enrichSupporters(supports);
    items = items.filter(
      (i) => trLower(i.name).includes(qNorm) || trLower(i.headline).includes(qNorm),
    );
    const page = items.slice(offset, offset + limit);
    const next = offset + limit < items.length ? encodeCursor({ searchOffset: offset + limit, q: qNorm }) : null;
    return ok({ items: page, nextCursor: next, total: items.length });
  }

  const exclusiveStartKey = cursorRaw && !cursorRaw.searchOffset ? cursorRaw : undefined;
  const res = await ddb.send(new QueryCommand({
    TableName: TABLE,
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :p)',
    ExpressionAttributeValues: { ':pk': `POST#${postId}`, ':p': 'SUPPORT#' },
    ExclusiveStartKey: exclusiveStartKey,
    Limit: limit,
  }));

  const items = await enrichSupporters(res.Items || []);
  return ok({ items, nextCursor: res.LastEvaluatedKey ? encodeCursor(res.LastEvaluatedKey) : null });
}
