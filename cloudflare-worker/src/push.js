// Ida ao Google, leitura do Firestore e envio de push. Usado pelas rotas (index.js) e pelos avisos do Recanto (live-room.js).
import { importPKCS8, SignJWT } from 'jose';
import { fromDoc } from './economy.js';
import { noticeLink, noticeOn, noticePref } from '../../shared/recanto-avisos.js';
import { serviceAccount } from './action-token.js';

// V37 · O token OAuth vale 1h. Reaproveitar entre requisições do mesmo isolate
// evita uma ida extra ao Google em cada push (~300–800 ms).
let cachedGoogleToken = { token: '', expiresAt: 0 };

export async function getGoogleAccessToken(env) {
  // Emulador local (testes): aceita o token especial "owner", que ignora as Rules.
  if (env.FIRESTORE_EMULATOR_HOST) return 'owner';
  if (cachedGoogleToken.token && Date.now() < cachedGoogleToken.expiresAt - 5 * 60 * 1000) {
    return cachedGoogleToken.token;
  }
  const sa = await serviceAccount(env);
  const now = Math.floor(Date.now()/1000);
  const key = await importPKCS8(sa.private_key, 'RS256');
  const assertion = await new SignJWT({
    scope: 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase.messaging'
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {'Content-Type':'application/x-www-form-urlencoded'},
    body: new URLSearchParams({ grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) throw new Error(`OAuth Google falhou: ${data.error_description || data.error || res.status}`);
  cachedGoogleToken = { token: data.access_token, expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000 };
  return data.access_token;
}

const firestoreBase = env => `${env.FIRESTORE_EMULATOR_HOST ? `http://${env.FIRESTORE_EMULATOR_HOST}` : 'https://firestore.googleapis.com'}/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents`;

export async function fsGet(env, accessToken, path) {
  const res = await fetch(`${firestoreBase(env)}/${path}`, { headers:{Authorization:`Bearer ${accessToken}`} });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore GET ${res.status}`);
  return res.json();
}

async function fsList(env, accessToken, path, maxDocs = 300) {
  const docs = [];
  let pageToken = '';
  do {
    const qs = `pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(`${firestoreBase(env)}/${path}?${qs}`, { headers:{Authorization:`Bearer ${accessToken}`} });
    if (!res.ok) throw new Error(`Firestore LIST ${res.status}`);
    const page = await res.json();
    docs.push(...(page.documents || []));
    pageToken = page.nextPageToken || '';
  } while (pageToken && docs.length < maxDocs);
  return docs;
}

async function fsDeleteByName(accessToken, name) {
  const res = await fetch(`https://firestore.googleapis.com/v1/${name}`, {
    method:'DELETE', headers:{Authorization:`Bearer ${accessToken}`}
  });
  return res.ok || res.status === 404;
}

// V37 · Escolhe os tokens mais recentes (o app atualiza updatedAt ao abrir).
// Antes eram os 20 primeiros em ordem alfabética: o aparelho atual podia ficar de fora.
export async function recipientTokens(env, accessToken, uid, max = 10) {
  const docs = await fsList(env, accessToken, `userProfiles/${encodeURIComponent(uid)}/fcmTokens`);
  return docs
    .map(d => ({
      name: d.name,
      token: field(d,'token'),
      platform: field(d,'platform') || 'web',
      updatedAt: Number(field(d,'updatedAt') || Date.parse(d.updateTime || '') || 0)
    }))
    .filter(t => t.token)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, max);
}

// Token que o FCM declarou morto (app desinstalado, dados limpos, token rotacionado).
const isDeadFcmToken = result => {
  if (result.ok) return false;
  if (result.status === 404) return true;
  return result.status === 400 && /registration token|UNREGISTERED|not a valid FCM/i.test(result.detail || '');
};

export async function sendToTokens(env, accessToken, tokens, notification, coupleId, notificationId, hideContent, actionToken, actionEndpoint) {
  const results = await Promise.all(tokens.map(tokenInfo =>
    sendFcm(env, accessToken, tokenInfo, notification, coupleId, notificationId, hideContent, actionToken, actionEndpoint)
      .catch(err => ({ ok:false, status:0, detail:String(err?.message || err), platform:tokenInfo.platform }))
  ));
  const dead = tokens.filter((_, i) => isDeadFcmToken(results[i]));
  if (dead.length) await Promise.all(dead.map(t => fsDeleteByName(accessToken, t.name).catch(() => false)));
  return { sent: results.filter(r => r.ok).length, total: results.length, removed: dead.length };
}

// Mesma tabela do app.js (NOTIFICATION_PREF_CATEGORY): tipo → chave de preferência.
const PREF_CATEGORY = {
  chat:'messages', chat_image:'messages', chat_audio:'messages', chat_file:'messages', messages:'messages',
  quest:'quests', quests:'quests', quest_approved:'quests', quest_rejected:'quests', quest_cancelled:'quests',
  checkin:'streak', streak:'streak',
  gift:'vouchers', gifts:'vouchers', voucher:'vouchers', vouchers:'vouchers',
  moment:'moments', moments:'moments',
  achievement:'achievements', achievements:'achievements',
  daily:'daily', daily_question:'daily', game:'games', games:'games', quick_game:'games', thinking:'messages',
  recanto:'recanto', recanto_visit:'recanto'
};
export const prefCategory = value => PREF_CATEGORY[String(value || '').toLowerCase()] || 'system';


// N7 · Notificações são só a fila do push: somem 30 dias depois (TTL em expiresAt).
export const NOTIFICATION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// Aviso do Recanto (notices.js): respeita as chaves da pessoa e diz se algum aparelho recebeu.
export async function sendRecantoNotice(env, { to, kind, title, body }) {
  const accessToken = await getGoogleAccessToken(env);
  const prefs = field(await fsGet(env, accessToken, `userProfiles/${encodeURIComponent(to)}`), 'notificationPrefs') || {};
  if (!noticeOn(prefs, kind)) return false;
  const tokens = await recipientTokens(env, accessToken, to), type = noticePref(kind);
  if (!tokens.length) return false;
  const notification = { fields: fsFields({ title, body, type, notificationCategory: type, senderName: 'Recanto do Elo' }) };
  const { sent } = await sendToTokens(env, accessToken, tokens, notification, '', `recanto_${crypto.randomUUID()}`, prefs.hideContent === true, '', '');
  return sent > 0;
}

function fsValue(value) {
  if (value === null || value === undefined) return {nullValue:null};
  if (typeof value === 'string') return {stringValue:value};
  if (typeof value === 'boolean') return {booleanValue:value};
  if (typeof value === 'number') return Number.isInteger(value) ? {integerValue:String(value)} : {doubleValue:value};
  if (value instanceof Date) return {timestampValue:value.toISOString()};
  if (Array.isArray(value)) return {arrayValue:{values:value.map(fsValue)}};
  if (typeof value === 'object') return {mapValue:{fields:Object.fromEntries(Object.entries(value).map(([k,v])=>[k,fsValue(v)]))}};
  return {stringValue:String(value)};
}
export const readFarm = async (env, uid) => fromDoc(await fsGet(env, await getGoogleAccessToken(env), `userProfiles/${encodeURIComponent(uid)}/recanto/state`));

export function fsFields(object) {
  return Object.fromEntries(Object.entries(object).map(([k,v])=>[k,fsValue(v)]));
}

export async function fsCreate(env, accessToken, collectionPath, documentId, object) {
  const url = `${firestoreBase(env)}/${collectionPath}?documentId=${encodeURIComponent(documentId)}`;
  const res = await fetch(url, {
    method:'POST',
    headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
    body:JSON.stringify({fields:fsFields(object)})
  });
  if (!res.ok) throw new Error(`Firestore CREATE ${res.status}: ${(await res.text()).slice(0,240)}`);
  return res.json();
}

export async function fsPatchFields(env, accessToken, documentPath, object) {
  const masks = Object.keys(object).map(key => `updateMask.fieldPaths=${encodeURIComponent(key)}`).join('&');
  const url = `${firestoreBase(env)}/${documentPath}?${masks}`;
  const res = await fetch(url, {
    method:'PATCH',
    headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
    body:JSON.stringify({fields:fsFields(object)})
  });
  if (!res.ok) throw new Error(`Firestore PATCH ${res.status}: ${(await res.text()).slice(0,240)}`);
  return res.json();
}

export async function fsPatchStatus(env, accessToken, coupleId, notificationId, status) {
  const name = `relationships/${encodeURIComponent(coupleId)}/notifications/${encodeURIComponent(notificationId)}`;
  const url = `${firestoreBase(env)}/${name}?updateMask.fieldPaths=pushStatus&updateMask.fieldPaths=pushSentAt`;
  await fetch(url, {
    method:'PATCH',
    headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
    body: JSON.stringify({fields:{pushStatus:{stringValue:status},pushSentAt:{integerValue:String(Date.now())}}})
  });
}

export function field(doc, key) {
  const v = doc?.fields?.[key];
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return Date.parse(v.timestampValue) || 0;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k,val])=>[k, unwrap(val)]));
  return undefined;
}
function unwrap(v){
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k,val])=>[k,unwrap(val)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(unwrap);
  return null;
}


async function sendFcm(env, accessToken, tokenInfo, notification, coupleId, notificationId, hideContent=false, actionToken="", actionEndpoint="") {
  const platform = String(tokenInfo.platform || 'web').toLowerCase();
  const type = String(field(notification,'type') || 'system').toLowerCase();
  const senderName = String(field(notification,'senderName') || 'Seu amor').slice(0,80);
  const rawPhoto = String(field(notification,'senderPhotoUrl') || '');
  const senderPhotoUrl = (!hideContent && /^https?:\/\//i.test(rawPhoto) && rawPhoto.length <= 1800) ? rawPhoto : '';
  const originalTitle = String(field(notification,'title') || 'Elo 💕');
  const originalBody = String(field(notification,'body') || 'Você tem uma novidade do seu amor.');
  const isMessage = ['chat','chat_image','chat_audio','chat_file','messages'].includes(type);
  const title = hideContent ? 'Elo 💕' : (isMessage ? senderName : originalTitle);
  const body = hideContent ? 'Você recebeu uma nova notificação no Elo.' : originalBody;
  const data = {
    title,
    body,
    type,
    notificationCategory:String(field(notification,'notificationCategory') || type),
    notificationId:String(notificationId),
    coupleId:String(coupleId),
    senderName: hideContent ? '' : senderName,
    senderUid: hideContent ? '' : String(field(notification,'senderUid') || ''),
    senderPhotoUrl,
    url: noticeLink(type),
    actionToken:String(actionToken || ''),
    actionEndpoint:String(actionEndpoint || '')
  };
  const channelId = ['chat','chat_image','chat_audio','chat_file','messages'].includes(type) ? 'elo_messages'
    : ['vouchers','gift','gifts'].includes(type) ? 'elo_gifts'
    : ['checkin','streak'].includes(type) ? 'elo_streak' : 'elo_general';
  const message = {token:tokenInfo.token,data};
  if (platform === 'android' || platform === 'native') {
    // APK 0.3.2: Android recebe data-only em alta prioridade.
    // O EloMessagingService nativo monta NotificationCompat.MessagingStyle,
    // permitindo avatar real do remetente em vez de usar a imagem como banner.
    message.android = {
      priority:'high',
      ttl:'86400s'
    };
    data.channelId = channelId;
    data.sentAt = String(Date.now());
  } else {
    // Web/PWA permanece data-only para o service worker ser a única camada que exibe a notificação.
    message.webpush = {headers:{Urgency:'high',TTL:'86400'},fcmOptions:{link:'./index.html'}};
  }
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/messages:send`, {
    method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'}, body:JSON.stringify({message})
  });
  const detail = await res.text();
  return {ok:res.ok,status:res.status,detail,platform};
}
