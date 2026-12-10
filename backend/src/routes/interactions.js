import { GetCommand, PutCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE, keys, now, newId } from '../lib/db.js';
import { ok, created, HttpError, requireUser } from '../lib/http.js';
import { validateComment } from '../lib/validate.js';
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

// POST /posts/{id}/comments   { text, type: 'yorum' | 'gordum', location? }
export async function addComment(event, body) {
  const user = requireUser(event);
  const postId = event.pathParameters.id;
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
