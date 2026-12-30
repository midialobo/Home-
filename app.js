import {firebaseConfig, vapidKey} from './config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth, onAuthStateChanged, signInWithEmailAndPassword} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {initializeFirestore, persistentLocalCache, collection, doc, query, where, orderBy, limit, getDoc, getDocFromServer, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {getMessaging, getToken, isSupported} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js';

const $ = i => document.getElementById(i);
const app = initializeApp(firebaseConfig), auth = getAuth(app);
const fs = initializeFirestore(app, {localCache: persistentLocalCache()});

// Sem internet, a gravação fica guardada no celular e sobe depois
const write = p => navigator.onLine ? p : (p.catch(() => {}), Promise.resolve());
const snap = s => ({id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata});
const META = {includeMetadataChanges: true};
const wrap = (c, parts = []) => ({
  where: (f, o, v) => wrap(c, [...parts, where(f, o, v)]),
  orderBy: (f, d) => wrap(c, [...parts, orderBy(f, d)]),
  limit: n => wrap(c, [...parts, limit(n)]),
  onSnapshot: (cb, err) => onSnapshot(query(collection(fs, c), ...parts), META, s => cb({docs: s.docs.map(snap), metadata: s.metadata}), err)
});
const db = {
  collection: c => wrap(c),
  doc: p => { const r = doc(fs, p); return {
    get: async () => snap(await getDoc(r)),
    set: o => write(setDoc(r, o)), update: o => write(updateDoc(r, o)), delete: () => write(deleteDoc(r)),
    onSnapshot: (cb, err) => onSnapshot(r, META, s => cb(snap(s)), err)
  }; }
};

// As limpezas iniciais chegam por um link de uso único (#inicio=...), nunca pelo código, que é público
const seed = location.hash.startsWith('#inicio=') ? location.hash.slice(8) : null;
if (seed) history.replaceState(null, '', location.pathname);
async function firstTime() {
  if (!seed) return;
  const m = doc(fs, 'meta/inicio');
  if ((await getDocFromServer(m)).exists()) return;
  const list = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(decodeURIComponent(seed)), c => c.charCodeAt(0))));
  const b = writeBatch(fs);
  list.forEach(([id, name, months, days, next], i) => b.set(doc(fs, 'tasks/' + id), {name, months, days, next, last: null, pos: i + 1}));
  b.set(m, {feito: true});
  await b.commit();
}

const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('install').hidden = installed;
const sw = 'serviceWorker' in navigator ? navigator.serviceWorker.register('./sw.js') : null;

async function token(user) {
  const t = await getToken(getMessaging(app), {vapidKey, serviceWorkerRegistration: await sw && await navigator.serviceWorker.ready});
  await setDoc(doc(fs, 'tokens/' + t), {email: user.email, at: Date.now()});
}
async function bell(user) {
  if (!installed || !sw || !('Notification' in window) || !await isSupported()) return;
  if (Notification.permission === 'granted') return token(user).catch(() => {});
  $('bell').hidden = false;
  $('bell').onclick = async () => {
    if (await Notification.requestPermission() !== 'granted') { $('bell').textContent = 'Avisos bloqueados nos Ajustes'; return; }
    $('bell').textContent = 'Ativando…';
    try { await token(user); $('bell').textContent = 'Avisos ativados'; setTimeout(() => $('bell').hidden = true, 2500); }
    catch { $('bell').textContent = 'Não ativou. Tentar de novo'; }
  };
}

let started = false;
onAuthStateChanged(auth, async user => {
  $('login').hidden = !!user;
  if (!user || started) return;
  started = true;
  if (navigator.onLine) await firstTime().catch(() => {});
  window.dbReady(db);
  bell(user).catch(() => {});
});
$('lform').addEventListener('submit', async e => {
  e.preventDefault();
  const b = $('lgo'), er = $('lerr'); b.disabled = true; er.textContent = '';
  try { await signInWithEmailAndPassword(auth, $('lemail').value.trim(), $('lpass').value); $('lpass').value = ''; }
  catch (x) { er.textContent = x.code === 'auth/network-request-failed' ? 'Sem internet. Tente de novo.' : x.code === 'auth/too-many-requests' ? 'Muitas tentativas. Espere alguns minutos.' : 'E-mail ou senha não conferem.'; }
  b.disabled = false;
});
