// DynamoDB istemcisi ve anahtar semasi (single-table design)
//
//  Varlik            PK                 SK                              GSI'lar
//  ---------------   -----------------  ------------------------------  ---------------------------------------------
//  Kullanici         USER#<sub>         PROFILE
//  Ilan              POST#<id>          META                            GSI1: FEED / <ts>#<id>
//                                                                       GSI2: CAT#<kategori> / <ts>#<id>
//                                                                       GSI3: USER#<sub> / POST#<ts>
//  Yorum/Gordum      POST#<id>          COMMENT#<ts>#<cid>
//  Destek (ilan)     POST#<id>          SUPPORT#<sub>
//  Destek (kull.)    USER#<sub>         SUPPORT#<postId>
//  Bildirim          USER#<sub>         NOTIF#<ts>#<nid>                (ttl: 90 gun)
//  Istatistik        STATS              GLOBAL

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

export const TABLE = process.env.TABLE_NAME;

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true, convertEmptyValues: false },
});

export const keys = {
  user: (sub) => ({ PK: `USER#${sub}`, SK: 'PROFILE' }),
  post: (id) => ({ PK: `POST#${id}`, SK: 'META' }),
  comment: (postId, ts, cid) => ({ PK: `POST#${postId}`, SK: `COMMENT#${ts}#${cid}` }),
  postSupport: (postId, sub) => ({ PK: `POST#${postId}`, SK: `SUPPORT#${sub}` }),
  userSupport: (sub, postId) => ({ PK: `USER#${sub}`, SK: `SUPPORT#${postId}` }),
  notif: (sub, ts, nid) => ({ PK: `USER#${sub}`, SK: `NOTIF#${ts}#${nid}` }),
  stats: () => ({ PK: 'STATS', SK: 'GLOBAL' }),
};

/** DynamoDB'ye ait ic alanlari yanitlardan temizle */
export function clean(item) {
  if (!item) return item;
  const { PK, SK, GSI1PK, GSI1SK, GSI2PK, GSI2SK, GSI3PK, GSI3SK, searchText, ttl, entity, ...rest } = item;
  return rest;
}

export const now = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();
