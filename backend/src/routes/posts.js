import { GetCommand, PutCommand, QueryCommand, UpdateCommand, BatchWriteCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE, keys, clean, now, newId } from '../lib/db.js';
import { ok, created, noContent, HttpError, requireUser, encodeCursor, decodeCursor } from '../lib/http.js';
import { validatePostInput, CATEGORIES } from '../lib/validate.js';
import { getProfile } from './users.js';

const trLower = (s) => (s || '').toLocaleLowerCase('tr-TR');
const buildSearchText = (p) => trLower([p.title, p.description, p.city, p.district, p.location, ...Object.values(p.details || {})].join(' '));

async function loadPost(id) {
  const { Item } = await ddb.send(new GetCommand({ TableName: TABLE, Key: keys.post(id) }));
  if (!Item) throw new HttpError(404, 'İlan bulunamadı');
  return Item;
}

function readCachedStats(Item) {
  if (!Item) return null;
  const keys = ['total', 'active', 'resolved'];
  if (!keys.every((k) => Item[k] !== undefined && Item[k] !== null)) return null;
  return {
    total: Number(Item.total),
    active: Number(Item.active),
    resolved: Number(Item.resolved),
  };
}

function statsValid({ total, active, resolved }) {
  const nums = [total, active, resolved];
  if (nums.some((v) => !Number.isFinite(v) || v < 0)) return false;
  return active + resolved === total;
}

/** Ilan meta kayitlarindan gercek sayaclari hesaplar (STATS onbellegi ile uyumsuzsa). */
async function recomputeStatsFromFeed() {
  let total = 0;
  let active = 0;
  let resolved = 0;
  let lastKey;
  do {
    const res = await ddb.send(new QueryCommand({
      TableName: TABLE,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk',
      ExpressionAttributeValues: { ':pk': 'FEED' },
      ProjectionExpression: '#st',
      ExpressionAttributeNames: { '#st': 'status' },
      ExclusiveStartKey: lastKey,
    }));
    for (const it of res.Items || []) {
      total += 1;
      if (it.status === 'cozuldu') resolved += 1;
      else active += 1;
    }
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);
  return { total, active, resolved };
}

async function saveStats(stats) {
  await ddb.send(new PutCommand({
    TableName: TABLE,
    Item: { ...keys.stats(), entity: 'Stats', ...stats },
  }));
}

/** Atomik sayac guncellemesi; kayit yoksa sifirdan baslar (eksik ADD ile negatif sayac onlenir). */
async function bumpStats({ total = 0, active = 0, resolved = 0 }) {
  if (!total && !active && !resolved) return;
  await ddb.send(new UpdateCommand({
    TableName: TABLE,
    Key: keys.stats(),
    UpdateExpression:
      'SET #total = if_not_exists(#total, :zero) + :dt, #active = if_not_exists(#active, :zero) + :da, #resolved = if_not_exists(#resolved, :zero) + :dr',
    ExpressionAttributeNames: {
      '#total': 'total',
      '#active': 'active',
      '#resolved': 'resolved',
    },
    ExpressionAttributeValues: {
      ':zero': 0,
      ':dt': total,
      ':da': active,
      ':dr': resolved,
    },
  }));
}

// GET /posts?category=&type=&city=&status=&q=&limit=&cursor=
export async function listPosts(event) {
  const q = event.queryStringParameters || {};
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 10, 1), 50);

  const params = { TableName: TABLE, ScanIndexForward: false };
  if (q.category && CATEGORIES.includes(q.category)) {
    Object.assign(params, { IndexName: 'GSI2', KeyConditionExpression: 'GSI2PK = :pk', ExpressionAttributeValues: { ':pk': `CAT#${q.category}` } });
  } else {
    Object.assign(params, { IndexName: 'GSI1', KeyConditionExpression: 'GSI1PK = :pk', ExpressionAttributeValues: { ':pk': 'FEED' } });
  }

  const filters = [];
  const names = {};
  if (q.type) { filters.push('#type = :type'); names['#type'] = 'type'; params.ExpressionAttributeValues[':type'] = q.type; }
  if (q.status) { filters.push('#status = :status'); names['#status'] = 'status'; params.ExpressionAttributeValues[':status'] = q.status; }
  if (q.city) { filters.push('city = :city'); params.ExpressionAttributeValues[':city'] = q.city; }
  if (q.q) { filters.push('contains(searchText, :q)'); params.ExpressionAttributeValues[':q'] = trLower(q.q.trim()).slice(0, 50); }
  if (filters.length) params.FilterExpression = filters.join(' AND ');
  if (Object.keys(names).length) params.ExpressionAttributeNames = names;

  // Filtre varken DynamoDB Limit'i filtreden once uygular; yeterli sonuc toplanana kadar devam et
  const items = [];
  let lastKey = decodeCursor(q.cursor);
  let rounds = 0;
  do {
    const res = await ddb.send(new QueryCommand({ ...params, ExclusiveStartKey: lastKey, Limit: filters.length ? 50 : limit - items.length }));
    for (const it of res.Items || []) {
      if (items.length < limit) { items.push(it); lastKey = { PK: it.PK, SK: it.SK, [`${params.IndexName}PK`]: it[`${params.IndexName}PK`], [`${params.IndexName}SK`]: it[`${params.IndexName}SK`] }; }
    }
    if (items.length >= limit) break;
    lastKey = res.LastEvaluatedKey;
    rounds++;
  } while (lastKey && rounds < 8);

  return ok({ items: items.map(clean), nextCursor: items.length >= limit || lastKey ? encodeCursor(lastKey) : null });
}

// GET /posts/{id}
export async function getPost(event) {
  const id = event.pathParameters.id;
  const res = await ddb.send(new QueryCommand({
    TableName: TABLE,
    KeyConditionExpression: 'PK = :pk',
    ExpressionAttributeValues: { ':pk': `POST#${id}` },
  }));
  const meta = res.Items.find((i) => i.SK === 'META');
  if (!meta) throw new HttpError(404, 'İlan bulunamadı');
  const comments = res.Items.filter((i) => i.SK.startsWith('COMMENT#')).map(clean);
  return ok({ post: clean(meta), comments });
}

// POST /posts
export async function createPost(event, body) {
  const user = requireUser(event);
  const data = validatePostInput(body);
  const profile = await getProfile(user);
  const id = newId();
  const ts = now();

  const post = {
    id, ...data,
    images: data.images || [],
    details: data.details || {},
    status: 'aktif',
    authorId: user.id,
    authorName: profile.name,
    authorAvatar: profile.avatar,
    authorHeadline: profile.headline,
    commentCount: 0,
    supportCount: 0,
    createdAt: ts,
    updatedAt: ts,
  };

  await ddb.send(new PutCommand({
    TableName: TABLE,
    Item: {
      ...keys.post(id), entity: 'Post', ...post,
      GSI1PK: 'FEED', GSI1SK: `${ts}#${id}`,
      GSI2PK: `CAT#${post.category}`, GSI2SK: `${ts}#${id}`,
      GSI3PK: `USER#${user.id}`, GSI3SK: `POST#${ts}`,
      searchText: buildSearchText(post),
    },
  }));
  await bumpStats({ total: 1, active: 1 });
  return created({ post });
}

// PATCH /posts/{id}  (yalnizca ilan sahibi)
export async function updatePost(event, body) {
  const user = requireUser(event);
  const id = event.pathParameters.id;
  const existing = await loadPost(id);
  if (existing.authorId !== user.id) throw new HttpError(403, 'Bu ilanı düzenleme yetkiniz yok');

  const data = validatePostInput(body, { partial: true });
  if (!Object.keys(data).length) throw new HttpError(400, 'Güncellenecek alan yok');
  const merged = { ...existing, ...data, updatedAt: now() };
  if (data.status === 'cozuldu' && existing.status !== 'cozuldu') merged.resolvedAt = merged.updatedAt;
  if (data.category) { merged.GSI2PK = `CAT#${data.category}`; }
  merged.searchText = buildSearchText(merged);

  await ddb.send(new PutCommand({ TableName: TABLE, Item: merged, ConditionExpression: 'attribute_exists(PK)' }));

  if (data.status && data.status !== existing.status) {
    const toResolved = data.status === 'cozuldu';
    await bumpStats({ active: toResolved ? -1 : 1, resolved: toResolved ? 1 : -1 });
  }
  return ok({ post: clean(merged) });
}

// DELETE /posts/{id}  (yalnizca ilan sahibi) - yorumlar ve destekler de silinir
export async function deletePost(event) {
  const user = requireUser(event);
  const id = event.pathParameters.id;
  const existing = await loadPost(id);
  if (existing.authorId !== user.id) throw new HttpError(403, 'Bu ilanı silme yetkiniz yok');

  let lastKey;
  do {
    const res = await ddb.send(new QueryCommand({
      TableName: TABLE, KeyConditionExpression: 'PK = :pk', ExpressionAttributeValues: { ':pk': `POST#${id}` },
      ProjectionExpression: 'PK, SK', ExclusiveStartKey: lastKey,
    }));
    const all = res.Items || [];
    for (let i = 0; i < all.length; i += 25) {
      await ddb.send(new BatchWriteCommand({
        RequestItems: { [TABLE]: all.slice(i, i + 25).map((k) => ({ DeleteRequest: { Key: { PK: k.PK, SK: k.SK } } })) },
      }));
    }
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);

  const wasActive = existing.status === 'aktif';
  await bumpStats({ total: -1, active: wasActive ? -1 : 0, resolved: wasActive ? 0 : -1 });
  return noContent();
}

// GET /stats — onbellek (STATS) ile feed her zaman karsilastirilir; ilanlar tek gercek kaynak.
export async function getStats() {
  const fresh = await recomputeStatsFromFeed();
  const { Item } = await ddb.send(new GetCommand({ TableName: TABLE, Key: keys.stats() }));
  const cached = readCachedStats(Item);
  if (!cached || !statsValid(cached) || cached.total !== fresh.total || cached.active !== fresh.active || cached.resolved !== fresh.resolved) {
    await saveStats(fresh);
  }
  return ok(fresh);
}

// Kullanicinin ilanlari (GSI3)
export async function listPostsByUser(userId, limit = 20) {
  const res = await ddb.send(new QueryCommand({
    TableName: TABLE, IndexName: 'GSI3',
    KeyConditionExpression: 'GSI3PK = :pk AND begins_with(GSI3SK, :p)',
    ExpressionAttributeValues: { ':pk': `USER#${userId}`, ':p': 'POST#' },
    ScanIndexForward: false, Limit: limit,
  }));
  return (res.Items || []).map(clean);
}

