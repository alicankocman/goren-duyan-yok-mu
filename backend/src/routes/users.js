import { GetCommand, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE, keys, clean, now } from '../lib/db.js';
import { ok, HttpError, requireUser, parseBody } from '../lib/http.js';
import { validateProfile } from '../lib/validate.js';
import { listPostsByUser } from './posts.js';

/** Profili getir; yoksa JWT bilgileriyle olustur (PostConfirmation tetikleyicisi calismadiysa yedek) */
export async function getProfile(user) {
  const { Item } = await ddb.send(new GetCommand({ TableName: TABLE, Key: keys.user(user.id) }));
  if (Item) return clean(Item);
  const profile = { id: user.id, name: user.name, email: user.email, headline: '', city: '', bio: '', avatar: '', cover: '', createdAt: now() };
  await ddb.send(new PutCommand({
    TableName: TABLE, Item: { ...keys.user(user.id), entity: 'User', ...profile },
    ConditionExpression: 'attribute_not_exists(PK)',
  })).catch((e) => { if (e.name !== 'ConditionalCheckFailedException') throw e; });
  return profile;
}

const publicProfile = ({ email, phone, ...p }) => p;

// GET /me
export async function getMe(event) {
  const user = requireUser(event);
  return ok({ profile: await getProfile(user), posts: await listPostsByUser(user.id, 50) });
}

// PUT /me
export async function updateMe(event) {
  const user = requireUser(event);
  const data = validateProfile(parseBody(event));
  await getProfile(user);
  const entries = Object.entries(data);
  if (!entries.length) throw new HttpError(400, 'Güncellenecek alan yok');
  const res = await ddb.send(new UpdateCommand({
    TableName: TABLE, Key: keys.user(user.id),
    UpdateExpression: 'SET ' + entries.map((_, i) => `#k${i} = :v${i}`).join(', ') + ', updatedAt = :u',
    ExpressionAttributeNames: Object.fromEntries(entries.map(([k], i) => [`#k${i}`, k])),
    ExpressionAttributeValues: { ...Object.fromEntries(entries.map(([, v], i) => [`:v${i}`, v ?? ''])), ':u': now() },
    ReturnValues: 'ALL_NEW',
  }));
  // Not: eski ilanlardaki authorName/authorAvatar alanlari denormalize edilmistir;
  // gerekirse DynamoDB Stream + Lambda ile toplu guncellenebilir.
  return ok({ profile: clean(res.Attributes) });
}

// GET /users/{id}
export async function getUserPublic(event) {
  const id = event.pathParameters.id;
  const { Item } = await ddb.send(new GetCommand({ TableName: TABLE, Key: keys.user(id) }));
  if (!Item) throw new HttpError(404, 'Kullanıcı bulunamadı');
  return ok({ profile: publicProfile(clean(Item)), posts: await listPostsByUser(id, 50) });
}

// GET /me/notifications
export async function getNotifications(event) {
  const user = requireUser(event);
  const res = await ddb.send(new QueryCommand({
    TableName: TABLE,
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :p)',
    ExpressionAttributeValues: { ':pk': `USER#${user.id}`, ':p': 'NOTIF#' },
    ScanIndexForward: false, Limit: 50,
  }));
  const items = (res.Items || []).map((i) => ({ ...clean(i), key: i.SK }));
  return ok({ items, unread: items.filter((i) => !i.read).length });
}

// POST /me/notifications/read  -> tumunu okundu isaretle
export async function markNotificationsRead(event) {
  const user = requireUser(event);
  const res = await ddb.send(new QueryCommand({
    TableName: TABLE,
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :p)',
    FilterExpression: '#r = :f',
    ExpressionAttributeNames: { '#r': 'read' },
    ExpressionAttributeValues: { ':pk': `USER#${user.id}`, ':p': 'NOTIF#', ':f': false },
  }));
  await Promise.all((res.Items || []).map((i) => ddb.send(new UpdateCommand({
    TableName: TABLE, Key: { PK: i.PK, SK: i.SK },
    UpdateExpression: 'SET #r = :t', ExpressionAttributeNames: { '#r': 'read' }, ExpressionAttributeValues: { ':t': true },
  }))));
  return ok({ updated: res.Items?.length || 0 });
}

// GET /me/supports -> kullanicinin destekledigi ilan id'leri
export async function getMySupports(event) {
  const user = requireUser(event);
  const ids = [];
  let lastKey;
  do {
    const res = await ddb.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :p)',
      ExpressionAttributeValues: { ':pk': `USER#${user.id}`, ':p': 'SUPPORT#' },
      ProjectionExpression: 'SK', ExclusiveStartKey: lastKey,
    }));
    for (const i of res.Items || []) ids.push(i.SK.slice('SUPPORT#'.length));
    lastKey = res.LastEvaluatedKey;
  } while (lastKey && ids.length < 2000);
  return ok({ postIds: ids });
}
