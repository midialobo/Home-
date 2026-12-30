import {initializeApp, cert} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
import {amanha, texto} from './texto.mjs';

initializeApp({credential: cert(JSON.parse(process.env.FIREBASE_CHAVE))});
const db = getFirestore(), teste = process.env.TESTE === 'true', dia = amanha();
const nomes = (await db.collection('tasks').where('next', '==', dia).get()).docs.map(d => d.data().name);
if (!nomes.length && !teste) { console.log('Sem limpeza em', dia); process.exit(0); }
const tokens = (await db.collection('tokens').get()).docs.map(d => d.id);
if (!tokens.length) { console.log('Nenhum celular com avisos ativados'); process.exit(0); }
const r = await getMessaging().sendEachForMulticast({tokens, webpush: {notification: {title: teste ? 'Teste do Home' : 'Limpeza amanhã', body: teste ? 'Os avisos estão funcionando.' : texto(dia, nomes)}}});
await Promise.all(r.responses.map((x, i) => ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(x.error?.code) ? db.doc('tokens/' + tokens[i]).delete() : null));
console.log('Enviados:', r.successCount, 'Falhas:', r.failureCount);
if (!r.successCount) process.exit(1);
