import { importX509, jwtVerify } from 'jose';
import { handleEconomyAction, EconomyError, firestoreRoot } from './economy.js';
import { handleSocialAction } from './social.js';
import { handleRecantoAction } from './recanto.js';
import { handleEloAction } from './elo.js';
import { needsAndroidUpdate } from '../../shared/app-version.js';
import { signActionToken, verifyActionToken } from './action-token.js';
import {
  NOTIFICATION_TTL_MS, field, fsCreate, fsFields, fsGet, fsPatchFields, fsPatchStatus, getGoogleAccessToken, prefCategory, recipientTokens, sendToTokens
} from './push.js';
import { connectLiveRoom, createLiveTicket } from './live-route.js';
import { roomBoard } from './live-room.js';
export { RecantoRoom } from './live-room.js';

const FIREBASE_CERTS = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const corsHeaders = env => ({
  'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Vary': 'Origin'
});

const json = (env, body, status=200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(env) }
});

const b64urlJson = part => JSON.parse(new TextDecoder().decode(
  Uint8Array.from(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')), c => c.charCodeAt(0))
));


async function verifyFirebaseIdToken(token, env) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Token inválido');
  const header = b64urlJson(parts[0]);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Cabeçalho JWT inválido');

  const certRes = await fetch(FIREBASE_CERTS, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!certRes.ok) throw new Error('Não foi possível carregar chaves do Firebase Auth');
  const certs = await certRes.json();
  const cert = certs[header.kid];
  if (!cert) throw new Error('Chave de assinatura desconhecida');
  const key = await importX509(cert, 'RS256');
  const { payload } = await jwtVerify(token, key, {
    algorithms: ['RS256'],
    audience: env.FIREBASE_PROJECT_ID,
    issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`
  });
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('UID ausente');
  return payload;
}

const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
const IMAGE_MEDIA_BYTES = 12 * 1024 * 1024;

function resolveMediaBucket(env) {
  const preferred = ['ELO_MEDIA','MEDIA_BUCKET','R2_BUCKET','BUCKET','MEDIA'];
  for (const name of preferred) {
    const value = env?.[name];
    if (value && typeof value.get === 'function' && typeof value.put === 'function' && typeof value.delete === 'function') return value;
  }
  for (const value of Object.values(env || {})) {
    if (value && typeof value === 'object' && typeof value.get === 'function' && typeof value.put === 'function' && typeof value.delete === 'function') return value;
  }
  return null;
}

function safeFileName(name='arquivo') {
  const cleaned = String(name || 'arquivo')
    .normalize('NFKC')
    .replace(/[\\/\0\r\n\t]/g,'_')
    .replace(/[<>:"|?*]/g,'_')
    .replace(/\s+/g,' ')
    .trim()
    .slice(0,180);
  return cleaned || 'arquivo';
}

function fileExt(name='') {
  const m = /\.([A-Za-z0-9]{1,12})$/.exec(String(name));
  return m ? m[1].toLowerCase() : '';
}

function mediaValidation(kind, contentType, fileName, size) {
  if (!Number.isFinite(size) || size <= 0) return 'Arquivo vazio';
  if (size > MAX_MEDIA_BYTES) return 'O arquivo deve ter até 25 MB';
  const type = String(contentType || 'application/octet-stream').toLowerCase();
  const ext = fileExt(fileName);
  if (kind === 'image') {
    if (size > IMAGE_MEDIA_BYTES) return 'A imagem deve ter até 12 MB';
    if (!type.startsWith('image/')) return 'Formato de imagem inválido';
  }
  if (kind === 'audio' && !(type.startsWith('audio/') || type === 'video/webm' || type === 'application/octet-stream')) return 'Formato de áudio inválido';
  if (kind === 'file') {
    const blocked = new Set(['exe','msi','apk','bat','cmd','com','dll','scr','ps1','sh','html','htm','svg']);
    if (blocked.has(ext)) return 'Esse tipo de arquivo não é permitido por segurança';
  }
  return '';
}

async function requireCaller(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) throw Object.assign(new Error('Não autenticado'), {status:401});
  try { return await verifyFirebaseIdToken(auth.slice(7), env); }
  catch (e) { throw Object.assign(new Error(e?.message || 'Token inválido'), {status:401}); }
}

async function requireRelationshipMember(env, accessToken, coupleId, uid) {
  const relationship = await fsGet(env, accessToken, `relationships/${encodeURIComponent(coupleId)}`);
  if (!relationship) throw Object.assign(new Error('Elo não encontrado'), {status:404});
  const users = field(relationship,'users') || {};
  if (!users[uid]) throw Object.assign(new Error('Usuário não pertence a este Elo'), {status:403});
  return {relationship, users};
}

function coupleCandidatesFromMediaObject(key, object) {
  const found = [];
  const add = value => {
    const v=String(value||'');
    if (/^[A-Za-z0-9_-]{1,160}$/.test(v) && !found.includes(v)) found.push(v);
  };
  add(object?.customMetadata?.coupleId);
  const parts = String(key || '').split('/').filter(Boolean);
  if (parts[0] === 'relationships' && parts[1]) add(parts[1]);
  if (['couples','chat','elo'].includes(parts[0]) && parts[1]) add(parts[1]);
  // Compatibilidade com chaves antigas: testa alguns segmentos plausíveis sem expor o objeto.
  const generic = new Set(['relationships','couples','chat','elo','media','image','images','audio','files','file','uploads']);
  for (const part of parts.slice(0,4)) if (!generic.has(part.toLowerCase())) add(part);
  return found;
}

async function handleMediaUpload(request, env, url) {
  try {
    const caller = await requireCaller(request, env);
    const coupleId = String(url.searchParams.get('coupleId') || '');
    const kind = String(url.searchParams.get('kind') || 'file').toLowerCase();
    const fileName = safeFileName(url.searchParams.get('fileName') || (kind === 'image' ? 'foto.jpg' : kind === 'audio' ? 'audio.webm' : 'arquivo'));
    if (!/^[A-Za-z0-9_-]{1,160}$/.test(coupleId)) return json(env,{ok:false,error:'Elo inválido'},400);
    if (!['image','audio','file'].includes(kind)) return json(env,{ok:false,error:'Tipo de mídia inválido'},400);

    const declared = Number(request.headers.get('Content-Length') || 0);
    if (declared > MAX_MEDIA_BYTES) return json(env,{ok:false,error:'O arquivo deve ter até 25 MB'},413);
    const body = await request.arrayBuffer();
    const size = body.byteLength;
    const contentType = String(request.headers.get('Content-Type') || 'application/octet-stream').split(';')[0].trim() || 'application/octet-stream';
    const validation = mediaValidation(kind, contentType, fileName, size);
    if (validation) return json(env,{ok:false,error:validation}, validation.includes('25 MB') || validation.includes('12 MB') ? 413 : 415);

    const accessToken = await getGoogleAccessToken(env);
    await requireRelationshipMember(env, accessToken, coupleId, caller.sub);
    const bucket = resolveMediaBucket(env);
    if (!bucket) return json(env,{ok:false,error:'R2 não configurado no Worker. Confira o binding do bucket em Settings > Bindings.'},503);

    const ext = fileExt(fileName);
    const suffix = ext ? `.${ext}` : '';
    const key = `relationships/${coupleId}/media/${kind}/${caller.sub}/${Date.now()}_${crypto.randomUUID().replace(/-/g,'').slice(0,16)}${suffix}`;
    await bucket.put(key, body, {
      httpMetadata:{contentType},
      customMetadata:{coupleId,ownerUid:String(caller.sub),kind,fileName}
    });
    return json(env,{ok:true,key,size,contentType,fileName,kind});
  } catch (err) {
    console.error('media-upload',err);
    return json(env,{ok:false,error:err?.message || 'Falha no upload'}, Number(err?.status || 500));
  }
}

async function handleMediaObject(request, env, url) {
  try {
    const caller = await requireCaller(request, env);
    const key = String(url.searchParams.get('key') || '');
    if (!key || key.length > 700 || key.includes('..')) return json(env,{ok:false,error:'Chave de mídia inválida'},400);
    const bucket = resolveMediaBucket(env);
    if (!bucket) return json(env,{ok:false,error:'R2 não configurado no Worker'},503);

    const object = request.method === 'DELETE' && typeof bucket.head === 'function' ? await bucket.head(key) : await bucket.get(key);
    if (!object) return json(env,{ok:false,error:'Arquivo não encontrado'},404);
    const accessToken = await getGoogleAccessToken(env);
    const candidates = coupleCandidatesFromMediaObject(key, object);
    let coupleId = '';
    for (const candidate of candidates) {
      try {
        await requireRelationshipMember(env, accessToken, candidate, caller.sub);
        coupleId = candidate;
        break;
      } catch (e) {
        if (![403,404].includes(Number(e?.status))) throw e;
      }
    }
    if (!coupleId) return json(env,{ok:false,error:'Arquivo sem vínculo autorizado com este Elo'},403);

    if (request.method === 'DELETE') {
      const ownerUid = String(object?.customMetadata?.ownerUid || '');
      if (ownerUid && ownerUid !== caller.sub) return json(env,{ok:false,error:'Somente quem enviou pode apagar este arquivo'},403);
      await bucket.delete(key);
      return json(env,{ok:true,deleted:true,key});
    }

    const headers = new Headers(corsHeaders(env));
    object.writeHttpMetadata?.(headers);
    const contentType = headers.get('Content-Type') || object?.httpMetadata?.contentType || 'application/octet-stream';
    headers.set('Content-Type', contentType);
    headers.set('Content-Length', String(object.size || 0));
    headers.set('Cache-Control','private, max-age=3600');
    headers.set('X-Content-Type-Options','nosniff');
    const kind = String(object?.customMetadata?.kind || '');
    const name = safeFileName(object?.customMetadata?.fileName || key.split('/').pop() || 'arquivo');
    const disposition = kind === 'file' ? 'attachment' : 'inline';
    headers.set('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(name)}`);
    return new Response(object.body,{status:200,headers});
  } catch (err) {
    console.error('media-object',err);
    return json(env,{ok:false,error:err?.message || 'Falha ao acessar mídia'}, Number(err?.status || 500));
  }
}

const CHAT_PUSH_TYPES = ['chat','chat_image','chat_audio','chat_file','messages'];
const CHAT_OPEN_FRESH_MS = 50000;

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, {status:204, headers:corsHeaders(env)});
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      return json(env,{ok:true,service:'elo-push',project:env.FIREBASE_PROJECT_ID || '',mediaStorage:!!resolveMediaBucket(env)},200);
    }
    if (url.pathname === '/media/upload') {
      if (request.method !== 'POST') return json(env,{ok:false,error:'Use POST /media/upload'},405);
      return handleMediaUpload(request, env, url);
    }
    if (url.pathname === '/recanto/live') return connectLiveRoom(request, env);
    if (url.pathname === '/economy' || url.pathname === '/social' || url.pathname === '/elo' || url.pathname === '/recanto') {
      if (request.method !== 'POST') return json(env,{ok:false,error:`Use POST ${url.pathname}`},405);
      try {
        const caller = await requireCaller(request, env);
        const body = await request.json().catch(() => ({}));
        if (needsAndroidUpdate({ minimum: env.MIN_ANDROID_VERSION, origin: request.headers.get('Origin'), app: body?.app })) {
          return json(env, { ok: false, error: 'Atualize o Elo para continuar', code: 'android_update_required' }, 426);
        }
        const accessToken = await getGoogleAccessToken(env);
        if (url.pathname === '/social') return json(env, await handleSocialAction(env, accessToken, caller.sub, body, firestoreRoot(env)));
        if (url.pathname === '/elo') return json(env, await handleEloAction(env, accessToken, caller.sub, caller, body, { bucket: resolveMediaBucket(env) }));
        if (url.pathname === '/recanto') {
          if (body?.action === 'recanto.live') {
            return json(env, await createLiveTicket(env, caller.sub, body, async coupleId => {
              const relationship = await fsGet(env, accessToken, 'relationships/' + encodeURIComponent(coupleId));
              return field(relationship, 'users');
            }));
          }
          return json(env, await handleRecantoAction(env, accessToken, caller.sub, body, roomBoard(env)));
        }
        return json(env, await handleEconomyAction(env, accessToken, caller.sub, body));
      } catch (err) {
        if (err instanceof EconomyError) return json(env,{ok:false,error:err.message,code:err.code},err.status);
        console.error('economy', err);
        return json(env,{ok:false,error:'Não foi possível concluir agora. Tente de novo.',code:'internal'}, Number(err?.status || 500));
      }
    }
    if (url.pathname === '/media') {
      if (!['GET','DELETE'].includes(request.method)) return json(env,{ok:false,error:'Use GET ou DELETE /media'},405);
      return handleMediaObject(request, env, url);
    }

    if (url.pathname === '/notification-action') {
      if (request.method !== 'POST') return json(env,{ok:false,error:'Use POST /notification-action'},405);
      try {
        const body = await request.json();
        const action = String(body.action || '');
        const text = String(body.text || '').trim().slice(0,2000);
        const token = await verifyActionToken(env, body.actionToken);
        if (!['reply','mark_read'].includes(action)) return json(env,{ok:false,error:'Ação inválida'},400);
        if (action === 'reply' && !text) return json(env,{ok:false,error:'Resposta vazia'},400);

        const {coupleId, notificationId, recipientUid, senderUid} = token;
        if (![coupleId, notificationId, recipientUid, senderUid].every(v => typeof v === 'string' && v.length > 0)) {
          return json(env,{ok:false,error:'Token incompleto'},400);
        }

        const accessToken = await getGoogleAccessToken(env);
        const relationship = await fsGet(env, accessToken, `relationships/${encodeURIComponent(coupleId)}`);
        const users = field(relationship,'users') || {};
        if (!users[recipientUid] || !users[senderUid]) return json(env,{ok:false,error:'Elo inválido'},403);

        // A ação pertence ao destinatário original. Primeiro marca a notificação como lida.
        await fsPatchFields(env, accessToken, `relationships/${encodeURIComponent(coupleId)}/notifications/${encodeURIComponent(notificationId)}`, {read:true});

        if (action === 'mark_read') {
          return json(env,{ok:true,action:'mark_read'});
        }

        const now = Date.now();
        const messageId = `${now}_${recipientUid}_notif_${crypto.randomUUID().slice(0,8)}`;
        await fsCreate(env, accessToken, `relationships/${encodeURIComponent(coupleId)}/messages`, messageId, {
          id:messageId,
          senderId:recipientUid,
          type:'text',
          text,
          timestamp:now,
          replyTo:null,
          reactions:{},
          readBy:{[recipientUid]:true},
          source:'notification_reply'
        });

        const replier = users[recipientUid] || {};
        const senderName = String(replier.name || 'Seu amor').slice(0,80);
        const photo = String(replier.photoUrl || '');
        const replyNotificationId = `notif_reply_${now}_${crypto.randomUUID().slice(0,8)}`;
        const replyNotification = {
          recipientUid:senderUid,
          senderUid:recipientUid,
          senderName,
          senderPhotoUrl:/^https?:\/\//i.test(photo) ? photo : '',
          title:`${senderName} enviou uma mensagem`,
          body:text.length > 100 ? text.slice(0,100) + '…' : text,
          type:'chat',
          notificationCategory:'chat',
          createdAt:now,
          // N7 · A política de TTL do Firestore apaga a notificação depois desta data.
          expiresAt:new Date(now + NOTIFICATION_TTL_MS),
          read:false,
          pushStatus:'pending'
        };
        await fsCreate(env, accessToken, `relationships/${encodeURIComponent(coupleId)}/notifications`, replyNotificationId, replyNotification);

        const targetProfile = await fsGet(env, accessToken, `userProfiles/${encodeURIComponent(senderUid)}`);
        const targetPrefs = field(targetProfile,'notificationPrefs') || {};
        const targetTokens = await recipientTokens(env, accessToken, senderUid);
        const actionPayload = await signActionToken(env, {
          coupleId,
          notificationId:replyNotificationId,
          recipientUid:senderUid,
          senderUid:recipientUid,
          exp:Date.now()+7*24*60*60*1000
        });
        const actionEndpoint = `${url.origin}/notification-action`;
        const replyMessagesEnabled = targetPrefs.messages !== false;
        const {sent} = replyMessagesEnabled
          ? await sendToTokens(env, accessToken, targetTokens, {fields:fsFields(replyNotification)}, coupleId, replyNotificationId, targetPrefs.hideContent === true, actionPayload, actionEndpoint)
          : {sent:0};
        await fsPatchStatus(env, accessToken, coupleId, replyNotificationId, !replyMessagesEnabled ? 'disabled' : sent ? 'sent' : (targetTokens.length ? 'failed' : 'no_token'));
        return json(env,{ok:true,action:'reply',messageId,sent,total:targetTokens.length});
      } catch (err) {
        console.error('notification-action', err);
        return json(env,{ok:false,error:err?.message || 'Erro na ação'},500);
      }
    }

    if (url.pathname !== '/push') return json(env,{ok:false,error:'Rota não encontrada'},404);
    if (request.method !== 'POST') return json(env,{ok:false,error:'Use POST /push'},405);

    try {
      const auth = request.headers.get('Authorization') || '';
      if (!auth.startsWith('Bearer ')) return json(env,{ok:false,error:'Não autenticado'},401);
      const caller = await verifyFirebaseIdToken(auth.slice(7), env);
      const body = await request.json();
      const coupleId = String(body.coupleId || '');
      const notificationId = String(body.notificationId || '');
      if (!/^[A-Za-z0-9_-]{1,160}$/.test(coupleId) || !/^[A-Za-z0-9_-]{1,160}$/.test(notificationId)) {
        return json(env,{ok:false,error:'Identificadores inválidos'},400);
      }

      const accessToken = await getGoogleAccessToken(env);
      const notification = await fsGet(env, accessToken, `relationships/${coupleId}/notifications/${notificationId}`);
      if (!notification) return json(env,{ok:false,error:'Notificação não encontrada'},404);

      const senderUid = field(notification,'senderUid');
      const recipientUid = field(notification,'recipientUid');
      if (!senderUid || senderUid !== caller.sub) return json(env,{ok:false,error:'Sem permissão para disparar esta notificação'},403);
      if (!recipientUid || recipientUid === senderUid) return json(env,{ok:false,error:'Destinatário inválido'},400);
      if (field(notification,'pushStatus') === 'sent') return json(env,{ok:true,alreadySent:true});

      const relationship = await fsGet(env, accessToken, `relationships/${coupleId}`);
      const users = field(relationship,'users') || {};
      if (!users[senderUid] || !users[recipientUid]) return json(env,{ok:false,error:'Usuários não pertencem a este Elo'},403);

      const profile = await fsGet(env, accessToken, `userProfiles/${recipientUid}`);
      const prefs = field(profile,'notificationPrefs') || {};
      // O tipo bruto (quest_approved, checkin, gift…) vem primeiro: notificações antigas
      // guardavam o tipo em notificationCategory, as novas já guardam a chave normalizada.
      const prefKey = prefCategory(field(notification,'type') || field(notification,'notificationCategory'));
      if (prefs[prefKey] === false) {
        await fsPatchStatus(env, accessToken, coupleId, notificationId, 'disabled');
        return json(env,{ok:true,disabledByPreference:true});
      }

      // V37 · Mensagem para quem está com a conversa aberta: não precisa de push (o app mostra na hora).
      // O app grava chatOpenAt a cada 30 s enquanto o chat do casal está na tela e zera ao sair.
      const rawType = String(field(notification,'type') || '').toLowerCase();
      if (CHAT_PUSH_TYPES.includes(rawType)) {
        const presence = await fsGet(env, accessToken, `relationships/${coupleId}/presence/${recipientUid}`).catch(() => null);
        const openAt = Number(field(presence,'chatOpenAt') || 0);
        if (openAt && Date.now() - openAt < CHAT_OPEN_FRESH_MS) {
          await fsPatchStatus(env, accessToken, coupleId, notificationId, 'in_chat');
          return json(env,{ok:true,recipientInChat:true});
        }
      }

      const tokens = await recipientTokens(env, accessToken, recipientUid);
      if (!tokens.length) {
        await fsPatchStatus(env, accessToken, coupleId, notificationId, 'no_token');
        return json(env,{ok:true,noTokens:true});
      }

      const hideContent = prefs.hideContent === true;
      const actionToken = await signActionToken(env, {
        coupleId,
        notificationId,
        recipientUid,
        senderUid,
        exp:Date.now()+7*24*60*60*1000
      });
      const actionEndpoint = `${url.origin}/notification-action`;
      const {sent:successes, total, removed} = await sendToTokens(env, accessToken, tokens, notification, coupleId, notificationId, hideContent, actionToken, actionEndpoint);
      await fsPatchStatus(env, accessToken, coupleId, notificationId, successes ? 'sent' : 'failed');
      return json(env,{ok:successes>0,sent:successes,total,removedTokens:removed}, successes ? 200 : 502);
    } catch (err) {
      console.error(err);
      return json(env,{ok:false,error:err?.message || 'Erro interno'},500);
    }
  }
};
