/* =====================================================================
   SPL 会員システムのデータ処理
   Firebase（本番）とデモモード（この端末だけに保存）の2通りで動きます。
   画面側はどちらでも同じ関数を呼ぶだけです。
   ===================================================================== */
import { FIREBASE_CONFIG, WELCOME_SP, CHIPS_PER_SP, MAX_SP_PER_EVENT, TIERS, TITLES } from "./spl-config.js";

/* ランクと称号 */
const STAT_KEYS = ["join", "first", "win1", "win2", "win3", "invite", "help", "exchange"];
export function statsOf(p) { const s = {}; for (const k of STAT_KEYS) s[k] = (p && p.stats && p.stats[k]) || 0; return s; }
export function tierOf(earned) {
  let i = 0; TIERS.forEach((t, n) => { if ((earned || 0) >= t.min) i = n; });
  const next = TIERS.slice(i + 1).find(t => !t.hidden) || null; // 隠しランクは予告しない
  return { ...TIERS[i], next };
}
export function titlesOf(p) { const s = statsOf(p); return TITLES.map(t => ({ ...t, got: !!t.ok(s) })); }
export function cleanTitle(p, id) { return titlesOf(p).some(t => t.got && t.id === id) ? id : ""; }

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 0/O・1/I を除いて読み間違いを防ぐ
export function makeCode() {
  const a = new Uint32Array(6);
  crypto.getRandomValues(a);
  return Array.from(a, n => CODE_CHARS[n % CODE_CHARS.length]).join("");
}
export function eventKey(name) {
  return String(name).trim().replace(/\s+/g, " ").replace(/[.\/#$\[\]~*`]/g, "_").slice(0, 60);
}
export function cleanName(s) { return String(s || "").trim().slice(0, 20); }

export const isDemo = !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey === "YOUR_API_KEY";

/* 日本語のエラーメッセージ */
export function errText(e) {
  const c = (e && (e.code || e.message)) || String(e);
  const map = {
    "auth/invalid-email": "メールアドレスの形式が正しくありません。",
    "auth/email-already-in-use": "このメールアドレスはすでに登録されています。ログインしてください。",
    "auth/weak-password": "パスワードは6文字以上にしてください。",
    "auth/invalid-credential": "メールアドレスかパスワードが違います。",
    "auth/wrong-password": "メールアドレスかパスワードが違います。",
    "auth/user-not-found": "メールアドレスかパスワードが違います。",
    "auth/too-many-requests": "試行回数が多すぎます。しばらく待ってからお試しください。",
    "auth/network-request-failed": "通信できませんでした。電波の良い場所でもう一度お試しください。",
    "permission-denied": "この操作の権限がありません。",
    "not-enough": "SPが足りません。",
    "over-limit": `この大会で交換できるのは合計 ${MAX_SP_PER_EVENT} SP までです。`,
    "no-member": "会員が見つかりません。",
    "bad-amount": "SPの数が正しくありません。",
    "no-event": "大会名を入れてください。",
    "no-reason": "付与の理由を入れてください。",
  };
  for (const k in map) if (c.includes(k)) return map[k];
  return "うまくいきませんでした（" + c + "）";
}
function fail(code) { const e = new Error(code); e.code = code; return e; }

function checkExchange(p, sp, evName) {
  if (!Number.isInteger(sp) || sp <= 0) throw fail("bad-amount");
  if (!evName.trim()) throw fail("no-event");
  const k = eventKey(evName);
  const used = (p.exchanged && p.exchanged[k]) || 0;
  if (used + sp > MAX_SP_PER_EVENT) throw fail("over-limit");
  if ((p.sp || 0) < sp) throw fail("not-enough");
  return { k, used };
}

/* ---------------------------------------------------------------------
   デモモード（localStorage）
   --------------------------------------------------------------------- */
function demoApi() {
  const KEY = "spl-demo-v1";
  const subs = new Set();
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const db = Object.assign({ users: {}, history: {}, session: null, admins: {} }, load());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} subs.forEach(f => f()); };
  const uidOf = () => "demo" + makeCode() + makeCode();
  const pub = u => u && ({ uid: u.uid, email: u.email });
  const profile = uid => { const u = db.users[uid]; if (!u || !u.name) return null; const { pw, ...p } = u; return p; };
  const later = f => setTimeout(f, 0);
  const addHist = (uid, h) => { (db.history[uid] ||= []).unshift({ id: makeCode(), at: Date.now(), ...h }); };

  return {
    mode: "demo",
    onUser(cb) { const f = () => cb(pub(db.users[db.session])); subs.add(f); later(f); return () => subs.delete(f); },
    async register(email, pw, name, grade) {
      email = String(email).trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw fail("auth/invalid-email");
      if (String(pw).length < 6) throw fail("auth/weak-password");
      if (Object.values(db.users).some(u => u.email === email)) throw fail("auth/email-already-in-use");
      const uid = uidOf();
      db.users[uid] = { uid, email, pw };
      db.session = uid;
      // デモでは最初の登録者を運営にする（試しやすくするため）
      if (!Object.keys(db.admins).length) db.admins[uid] = true;
      await this.createProfile(uid, name, grade);
    },
    async createProfile(uid, name, grade) {
      const u = db.users[uid];
      Object.assign(u, { name: cleanName(name), grade: grade || "", code: makeCode(), sp: WELCOME_SP, earned: WELCOME_SP, exchanged: {}, createdAt: Date.now() });
      addHist(uid, { type: "welcome", amount: WELCOME_SP, reason: "新規登録ボーナス", balance: WELCOME_SP });
      save();
    },
    async login(email, pw) {
      email = String(email).trim().toLowerCase();
      const u = Object.values(db.users).find(x => x.email === email && x.pw === pw);
      if (!u) throw fail("auth/invalid-credential");
      db.session = u.uid; save();
    },
    async logout() { db.session = null; save(); },
    async resetPassword() { /* デモでは何もしない */ },
    watchProfile(uid, cb) { const f = () => cb(profile(uid)); subs.add(f); later(f); return () => subs.delete(f); },
    watchHistory(uid, cb) { const f = () => cb((db.history[uid] || []).slice(0, 50)); subs.add(f); later(f); return () => subs.delete(f); },
    async updateProfile(uid, d) { const u = db.users[uid]; Object.assign(u, { name: cleanName(d.name), grade: d.grade || "", title: cleanTitle(u, d.title) }); save(); },
    async isAdmin(uid) { return !!db.admins[uid]; },
    async listMembers() { return Object.values(db.users).filter(u => u.name).map(u => profile(u.uid)).sort((a, b) => b.createdAt - a.createdAt); },
    async getMember(uid) { return profile(uid); },
    async grant(uid, sp, reason, by, key) {
      const u = db.users[uid]; if (!u) throw fail("no-member");
      if (!Number.isInteger(sp) || sp === 0 || Math.abs(sp) > 10000) throw fail("bad-amount");
      if (!String(reason).trim()) throw fail("no-reason");
      if (u.sp + sp < 0) throw fail("not-enough");
      u.sp += sp; if (sp > 0) u.earned += sp;
      if (key) u.stats = { ...(u.stats || {}), [key]: ((u.stats || {})[key] || 0) + 1 };
      addHist(uid, { type: sp > 0 ? "grant" : "fix", amount: sp, reason: String(reason).trim().slice(0, 40), balance: u.sp, by });
      save(); return { balance: u.sp };
    },
    async exchange(uid, sp, evName, by) {
      const u = db.users[uid]; if (!u) throw fail("no-member");
      const { k, used } = checkExchange(u, sp, evName);
      u.sp -= sp; u.exchanged = { ...(u.exchanged || {}), [k]: used + sp };
      u.stats = { ...(u.stats || {}), exchange: ((u.stats || {}).exchange || 0) + 1 };
      const chips = sp * CHIPS_PER_SP;
      addHist(uid, { type: "exchange", amount: -sp, chips, reason: evName.trim().slice(0, 40), balance: u.sp, by });
      save(); return { balance: u.sp, chips };
    },
  };
}

/* ---------------------------------------------------------------------
   Firebase（本番）
   --------------------------------------------------------------------- */
async function firebaseApi() {
  const V = "10.12.2";
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
  ]);
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = A.getAuth(app);
  const fs = F.getFirestore(app);
  const ms = t => (t && t.toMillis ? t.toMillis() : Date.now());
  const toProfile = s => (s.exists() ? { uid: s.id, ...s.data(), createdAt: ms(s.data().createdAt) } : null);

  return {
    mode: "firebase",
    onUser(cb) { return A.onAuthStateChanged(auth, u => cb(u && { uid: u.uid, email: u.email })); },
    async register(email, pw, name, grade) {
      const c = await A.createUserWithEmailAndPassword(auth, String(email).trim(), pw);
      await this.createProfile(c.user.uid, name, grade);
    },
    async createProfile(uid, name, grade) {
      const b = F.writeBatch(fs);
      b.set(F.doc(fs, "users", uid), {
        name: cleanName(name), grade: grade || "", code: makeCode(),
        sp: WELCOME_SP, earned: WELCOME_SP, exchanged: {}, createdAt: F.serverTimestamp(),
      });
      b.set(F.doc(fs, "users", uid, "history", "welcome"), {
        type: "welcome", amount: WELCOME_SP, reason: "新規登録ボーナス", balance: WELCOME_SP, at: F.serverTimestamp(),
      });
      await b.commit();
    },
    login: (email, pw) => A.signInWithEmailAndPassword(auth, String(email).trim(), pw),
    logout: () => A.signOut(auth),
    resetPassword: email => A.sendPasswordResetEmail(auth, String(email).trim()),
    watchProfile(uid, cb) { return F.onSnapshot(F.doc(fs, "users", uid), s => cb(toProfile(s)), () => cb(null)); },
    watchHistory(uid, cb) {
      const q = F.query(F.collection(fs, "users", uid, "history"), F.orderBy("at", "desc"), F.limit(50));
      return F.onSnapshot(q, s => cb(s.docs.map(d => ({ id: d.id, ...d.data(), at: ms(d.data().at) }))), () => cb([]));
    },
    async updateProfile(uid, d) {
      const p = toProfile(await F.getDoc(F.doc(fs, "users", uid)));
      return F.updateDoc(F.doc(fs, "users", uid), { name: cleanName(d.name), grade: d.grade || "", title: cleanTitle(p, d.title) });
    },
    async isAdmin(uid) { try { return (await F.getDoc(F.doc(fs, "admins", uid))).exists(); } catch { return false; } },
    async listMembers() {
      const s = await F.getDocs(F.query(F.collection(fs, "users"), F.orderBy("createdAt", "desc"), F.limit(500)));
      return s.docs.map(toProfile);
    },
    async getMember(uid) { return toProfile(await F.getDoc(F.doc(fs, "users", uid))); },
    async grant(uid, sp, reason, by, key) {
      if (!Number.isInteger(sp) || sp === 0 || Math.abs(sp) > 10000) throw fail("bad-amount");
      if (!String(reason).trim()) throw fail("no-reason");
      const ref = F.doc(fs, "users", uid);
      return F.runTransaction(fs, async t => {
        const s = await t.get(ref); if (!s.exists()) throw fail("no-member");
        const p = s.data(); const balance = (p.sp || 0) + sp;
        if (balance < 0) throw fail("not-enough");
        const upd = ["sp", balance, "earned", (p.earned || 0) + Math.max(sp, 0)];
        if (key) upd.push(new F.FieldPath("stats", key), ((p.stats || {})[key] || 0) + 1);
        t.update(ref, ...upd);
        t.set(F.doc(F.collection(fs, "users", uid, "history")), {
          type: sp > 0 ? "grant" : "fix", amount: sp, reason: String(reason).trim().slice(0, 40), balance, by, at: F.serverTimestamp(),
        });
        return { balance };
      });
    },
    async exchange(uid, sp, evName, by) {
      const ref = F.doc(fs, "users", uid);
      return F.runTransaction(fs, async t => {
        const s = await t.get(ref); if (!s.exists()) throw fail("no-member");
        const p = s.data(); const { k, used } = checkExchange(p, sp, evName);
        const balance = p.sp - sp, chips = sp * CHIPS_PER_SP;
        t.update(ref, "sp", balance, new F.FieldPath("exchanged", k), used + sp, new F.FieldPath("stats", "exchange"), ((p.stats || {}).exchange || 0) + 1);
        t.set(F.doc(F.collection(fs, "users", uid, "history")), {
          type: "exchange", amount: -sp, chips, reason: evName.trim().slice(0, 40), balance, by, at: F.serverTimestamp(),
        });
        return { balance, chips };
      });
    },
  };
}

export const api = isDemo ? demoApi() : await firebaseApi();
