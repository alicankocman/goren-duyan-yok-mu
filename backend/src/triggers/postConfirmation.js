// Cognito PostConfirmation: kullanici e-postasini dogruladiginda DynamoDB'de profil olusturur.
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE, keys, now } from '../lib/db.js';

export async function handler(event) {
  if (event.triggerSource !== 'PostConfirmation_ConfirmSignUp') return event;
  const a = event.request.userAttributes;
  await ddb.send(new PutCommand({
    TableName: TABLE,
    Item: {
      ...keys.user(a.sub), entity: 'User',
      id: a.sub, email: a.email, name: a.name || a.email.split('@')[0],
      headline: '', city: '', bio: '', avatar: '', cover: '', createdAt: now(),
    },
    ConditionExpression: 'attribute_not_exists(PK)',
  })).catch((e) => { if (e.name !== 'ConditionalCheckFailedException') throw e; });
  return event;
}
