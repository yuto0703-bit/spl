/* =====================================================================
   SPL 会員システムのデータ処理
   Firebase（本番）とデモモード（この端末だけに保存）の2通りで動きます。
   画面側はどちらでも同じ関数を呼ぶだけです。
   ===================================================================== */
import { FIREBASE_CONFIG, WELCOME_SP, CHIPS_PER_SP, MAX_SP_PER_EVENT, TIERS, GRANT_PRESETS } from "./spl-config.js";

/* ランク（★つき） */
const STAT_KEYS = ["join", "first", "win1", "win2", "win3", "invite", "help", "exchange", "lucky7"];
export function statsOf(p) { const s = {}; for (const k of STAT_KEYS) s[k] = (p && p.stats && p.stats[k]) || 0; return s; }
export const STEPS = TIERS.flatMap(t => t.stars.map((min, i) => ({ id: t.id, name: t.name, star: t.hidden ? 0 : i + 1, min, hidden: !!t.hidden })))
  .map((x, i) => ({ ...x, idx: i }));
export function tierOf(earned) {
  let cur = STEPS[0];
  for (const st of STEPS) if ((earned || 0) >= st.min) cur = st;
  const next = STEPS.slice(cur.idx + 1).find(x => !x.hidden) || null; // 隠しランクは予告しない
  return { ...cur, next, label: stepLabel(cur) };
}
export function stepLabel(st) { return st.star ? `${st.name}★${st.star}` : st.name; }
export function starStr(st) { return st.star ? "★".repeat(st.star) + "☆".repeat(3 - st.star) : "◆"; }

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

/* プロフィールの追加項目 */
export function cleanProfile(p, d) {
  const out = {
    name: cleanName(d.name),
    grade: String(d.grade || "").slice(0, 10),
    tPre: /^[a-z0-9-]{0,24}$/.test(d.tPre || "") ? d.tPre || "" : "",
    tSuf: /^[a-z0-9-]{0,24}$/.test(d.tSuf || "") ? d.tSuf || "" : "",
    tAward: /^[a-z0-9-]{0,24}$/.test(d.tAward || "") ? d.tAward || "" : "",
  };
  return out;
}

/* イベント */
export function capOf(ev) { return ev && Number.isInteger(ev.maxSp) ? ev.maxSp : MAX_SP_PER_EVENT; }
export function cleanEvent(d) {
  return {
    name: String(d.name || "").trim().slice(0, 40),
    date: String(d.date || "").slice(0, 16),
    place: String(d.place || "").trim().slice(0, 40),
    capacity: Math.max(0, Math.min(500, parseInt(d.capacity, 10) || 0)),
    note: String(d.note || "").trim().slice(0, 300),
    status: ["open", "closed", "done"].includes(d.status) ? d.status : "open",
    // チップ交換の上限SP（空なら標準の MAX_SP_PER_EVENT、0なら交換なし）
    maxSp: d.maxSp === "" || d.maxSp == null || isNaN(parseInt(d.maxSp, 10)) ? null : Math.max(0, Math.min(100000, parseInt(d.maxSp, 10))),
  };
}
const preset = key => GRANT_PRESETS.find(g => g.key === key);
/* 受付で付けるSP：参加 +α、はじめての人には「はじめての参加」も */
function checkInGrants(user, evName) {
  const s = statsOf(user), out = [];
  const j = preset("join"), f = preset("first");
  if (j) out.push({ key: "join", sp: j.sp, reason: `${j.label}（${evName}）` });
  if (f && s.join + s.first === 0) out.push({ key: "first", sp: f.sp, reason: `${f.label}（${evName}）` });
  return out;
}
/* 順位で付けるSP：1〜3位 */
function placeGrants(place, evName) {
  const g = preset("win" + place);
  return g && place >= 1 && place <= 3 ? [{ key: g.key, sp: g.sp, reason: `${g.label}（${evName}）` }] : [];
}
/* SPの付与をユーザーに適用し、履歴の内容を返す（デモと本番で共通） */
function applyGrants(user, grants) {
  let sp = user.sp || 0, earned = user.earned || 0; const stats = { ...(user.stats || {}) }; const hist = [];
  for (const g of grants) {
    sp += g.sp; earned += g.sp; stats[g.key] = (stats[g.key] || 0) + 1;
    if (sp === 777) stats.lucky7 = 1; // 隠し称号「ラッキー7」
    hist.push({ type: "grant", amount: g.sp, reason: g.reason, balance: sp });
  }
  return { sp, earned, stats, hist };
}

/* ガチャの記録（数字のID＝その日の1回、x〜＝かけら交換） */
export const SHARDS_NEED = 10;
function gachaList(pairs) {
  return pairs.map(([id, x]) => (String(id).startsWith("x") ? { id, day: null, ...x } : { id, day: +id, ...x }))
    .sort((a, b) => (b.day || 0) - (a.day || 0));
}
export function shardsOf(list) { return list.filter(x => x.dup).length - SHARDS_NEED * list.filter(x => x.ex).length; }
function gachaDoc(r, at) {
  const d = { item: r.item.id, sp: r.sp };
  if (r.dup) d.dup = true;
  if (r.ticket) d.ticket = r.ticket;
  if (at) d.at = at;
  return d;
}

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
    "over-limit": "この大会で交換できる上限を超えています。",
    "no-member": "会員が見つかりません。",
    "bad-amount": "SPの数が正しくありません。",
    "no-event": "大会名を入れてください。",
    "no-reason": "付与の理由を入れてください。",
    "already-in": "この人はもう受付済みです。",
    "gacha-done": "今日はもう回しました。また明日！",
    "ticket-used": "この引換券はもう使われています。",
    "ticket-bad": "この引換券は確認できませんでした（無効）。",
    "no-shards": "かけらが足りません。",
    "no-award": "特別賞を選んでください。",
    "already-results": "この大会の結果はもう登録されています。",
    "event-closed": "このイベントは申し込みを締め切っています。",
    "no-ev": "イベントが見つかりません。",
    "bad-place": "順位の入力を確認してください（同じ順位が重なっています）。",
  };
  for (const k in map) if (c.includes(k)) return map[k];
  return "うまくいきませんでした（" + c + "）";
}
function fail(code) { const e = new Error(code); e.code = code; return e; }

function checkExchange(p, sp, evName, cap = MAX_SP_PER_EVENT) {
  if (!Number.isInteger(sp) || sp <= 0) throw fail("bad-amount");
  if (!evName.trim()) throw fail("no-event");
  const k = eventKey(evName);
  const used = (p.exchanged && p.exchanged[k]) || 0;
  if (used + sp > cap) throw fail("over-limit");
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
  const db = Object.assign({ users: {}, history: {}, session: null, admins: {}, events: {}, entries: {}, gacha: {} }, load());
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
    async updateProfile(uid, d) { const u = db.users[uid]; Object.assign(u, cleanProfile(u, d)); save(); },
    async isAdmin(uid) { return !!db.admins[uid]; },
    async listMembers() { return Object.values(db.users).filter(u => u.name).map(u => profile(u.uid)).sort((a, b) => b.createdAt - a.createdAt); },
    async getMember(uid) { return profile(uid); },
    watchGacha(uid, cb) {
      const f = () => cb(gachaList(Object.entries(db.gacha[uid] || {}))); subs.add(f); later(f); return () => subs.delete(f);
    },
    async getGacha(uid) { return gachaList(Object.entries(db.gacha[uid] || {})); },
    async drawGacha(uid, day, r) {
      const g = (db.gacha[uid] ||= {}); if (g[day]) throw fail("gacha-done");
      g[day] = gachaDoc(r, Date.now());
      if (r.sp > 0) { const u = db.users[uid]; u.sp += r.sp; u.earned += r.sp; addHist(uid, { type: "gacha", amount: r.sp, reason: "デイリーガチャ", balance: u.sp }); }
      save();
    },
    async exchangeShards(uid, item) {
      const g = (db.gacha[uid] ||= {}); const st = shardsOf(gachaList(Object.entries(g)));
      if (st < SHARDS_NEED) throw fail("no-shards");
      g["x" + Date.now()] = { item, ex: true, at: Date.now() }; save();
    },
    async giveAward(uid, awardId, label, by) {
      const u = db.users[uid]; if (!u) throw fail("no-member"); if (!awardId) throw fail("no-award");
      u.awards = { ...(u.awards || {}), [awardId]: ((u.awards || {})[awardId] || 0) + 1 };
      addHist(uid, { type: "award", amount: 0, reason: label, balance: u.sp, by }); save();
    },
    async redeemTicket(uid, day, by) {
      const x = (db.gacha[uid] || {})[day]; if (!x || !x.ticket) throw fail("ticket-bad"); if (x.redeemed) throw fail("ticket-used");
      const u = db.users[uid]; u.sp += x.ticket; u.earned += x.ticket; if (u.sp === 777) u.stats = { ...(u.stats || {}), lucky7: 1 };
      x.redeemed = true; addHist(uid, { type: "grant", amount: x.ticket, reason: `ガチャ引換券 ${x.ticket} SP`, balance: u.sp, by });
      save(); return { balance: u.sp };
    },
    async grant(uid, sp, reason, by, key) {
      const u = db.users[uid]; if (!u) throw fail("no-member");
      if (!Number.isInteger(sp) || sp === 0 || Math.abs(sp) > 10000) throw fail("bad-amount");
      if (!String(reason).trim()) throw fail("no-reason");
      if (u.sp + sp < 0) throw fail("not-enough");
      u.sp += sp; if (sp > 0) u.earned += sp;
      if (key) u.stats = { ...(u.stats || {}), [key]: ((u.stats || {})[key] || 0) + 1 };
      if (u.sp === 777) u.stats = { ...(u.stats || {}), lucky7: 1 };
      addHist(uid, { type: sp > 0 ? "grant" : "fix", amount: sp, reason: String(reason).trim().slice(0, 40), balance: u.sp, by });
      save(); return { balance: u.sp };
    },
    async exchange(uid, sp, evName, by, cap) {
      const u = db.users[uid]; if (!u) throw fail("no-member");
      const { k, used } = checkExchange(u, sp, evName, cap);
      u.sp -= sp; u.exchanged = { ...(u.exchanged || {}), [k]: used + sp };
      u.stats = { ...(u.stats || {}), exchange: ((u.stats || {}).exchange || 0) + 1 };
      if (u.sp === 777) u.stats.lucky7 = 1;
      const chips = sp * CHIPS_PER_SP;
      addHist(uid, { type: "exchange", amount: -sp, chips, reason: evName.trim().slice(0, 40), balance: u.sp, by });
      save(); return { balance: u.sp, chips };
    },

    /* イベント */
    watchEvents(cb) {
      const f = () => cb(Object.entries(db.events).map(([id, e]) => ({ id, ...e })).sort((a, b) => (b.date || "").localeCompare(a.date || "")));
      subs.add(f); later(f); return () => subs.delete(f);
    },
    watchEntries(eid, cb) {
      const f = () => cb(Object.entries(db.entries[eid] || {}).map(([uid, x]) => ({ uid, ...x })).sort((a, b) => a.at - b.at));
      subs.add(f); later(f); return () => subs.delete(f);
    },
    async saveEvent(id, d) {
      const e = cleanEvent(d);
      if (id) Object.assign(db.events[id], e); else { id = "ev" + makeCode(); db.events[id] = { ...e, createdAt: Date.now() }; }
      save(); return id;
    },
    async deleteEvent(id) { delete db.events[id]; delete db.entries[id]; save(); },
    async apply(eid, uid) {
      const ev = db.events[eid]; if (!ev) throw fail("no-ev"); if (ev.status !== "open") throw fail("event-closed");
      (db.entries[eid] ||= {})[uid] = { name: db.users[uid].name, at: Date.now(), checkedIn: false }; save();
    },
    async cancel(eid, uid) {
      const ev = db.events[eid]; if (!ev || ev.status !== "open") throw fail("event-closed");
      const x = (db.entries[eid] || {})[uid]; if (x && x.checkedIn) throw fail("already-in");
      delete db.entries[eid][uid]; save();
    },
    async checkIn(eid, uid, by) {
      const ev = db.events[eid]; if (!ev) throw fail("no-ev");
      const u = db.users[uid]; if (!u) throw fail("no-member");
      const ents = (db.entries[eid] ||= {}); const x = ents[uid];
      if (x && x.checkedIn) throw fail("already-in");
      const gs = checkInGrants(u, ev.name), r = applyGrants(u, gs);
      ents[uid] = { ...(x || { name: u.name, at: Date.now(), walkin: true }), checkedIn: true, checkedAt: Date.now() };
      Object.assign(u, { sp: r.sp, earned: r.earned, stats: r.stats, attended: [...new Set([...(u.attended || []), eid])] });
      r.hist.forEach(h => addHist(uid, { ...h, by }));
      save(); return { balance: r.sp, granted: gs };
    },
    async saveResults(eid, placements, by) {
      const ev = db.events[eid]; if (!ev) throw fail("no-ev"); if (ev.resultsAt) throw fail("already-results");
      const n = Object.values(db.entries[eid] || {}).filter(x => x.checkedIn).length;
      for (const { uid, place } of placements) {
        const u = db.users[uid]; if (!u) continue;
        const r = applyGrants(u, placeGrants(place, ev.name));
        Object.assign(u, { sp: r.sp, earned: r.earned, stats: r.stats, results: [...(u.results || []), { eid, ev: ev.name, date: ev.date, place, n }] });
        r.hist.forEach(h => addHist(uid, { ...h, by }));
        if (db.entries[eid] && db.entries[eid][uid]) db.entries[eid][uid].place = place;
      }
      Object.assign(ev, { status: "done", resultsAt: Date.now(), results: placements.map(p => ({ ...p, name: (db.users[p.uid] || {}).name || "" })) });
      save();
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
      return F.updateDoc(F.doc(fs, "users", uid), cleanProfile(p, d));
    },
    async isAdmin(uid) { try { return (await F.getDoc(F.doc(fs, "admins", uid))).exists(); } catch { return false; } },
    async listMembers() {
      const s = await F.getDocs(F.query(F.collection(fs, "users"), F.orderBy("createdAt", "desc"), F.limit(500)));
      return s.docs.map(toProfile);
    },
    async getMember(uid) { return toProfile(await F.getDoc(F.doc(fs, "users", uid))); },
    watchGacha(uid, cb) {
      return F.onSnapshot(F.collection(fs, "users", uid, "gacha"), s => cb(gachaList(s.docs.map(d => [d.id, d.data()]))), () => cb([]));
    },
    async getGacha(uid) { return gachaList((await F.getDocs(F.collection(fs, "users", uid, "gacha"))).docs.map(d => [d.id, d.data()])); },
    async drawGacha(uid, day, r) {
      const uRef = F.doc(fs, "users", uid), gRef = F.doc(fs, "users", uid, "gacha", String(day));
      return F.runTransaction(fs, async t => {
        const [us, gs] = [await t.get(uRef), await t.get(gRef)];
        if (gs.exists()) throw fail("gacha-done");
        t.set(gRef, { ...gachaDoc(r), at: F.serverTimestamp() });
        if (r.sp > 0) {
          const u = us.data(), balance = (u.sp || 0) + r.sp;
          t.update(uRef, { sp: balance, earned: (u.earned || 0) + r.sp });
          t.set(F.doc(fs, "users", uid, "history", "g" + day), { type: "gacha", amount: r.sp, reason: "デイリーガチャ", balance, at: F.serverTimestamp() });
        }
      });
    },
    async exchangeShards(uid, item) {
      const list = await this.getGacha(uid);
      if (shardsOf(list) < SHARDS_NEED) throw fail("no-shards");
      await F.setDoc(F.doc(fs, "users", uid, "gacha", "x" + Date.now()), { item, ex: true, at: F.serverTimestamp() });
    },
    async giveAward(uid, awardId, label, by) {
      if (!awardId) throw fail("no-award");
      const uRef = F.doc(fs, "users", uid);
      return F.runTransaction(fs, async t => {
        const us = await t.get(uRef); if (!us.exists()) throw fail("no-member");
        const u = us.data();
        t.update(uRef, new F.FieldPath("awards", awardId), ((u.awards || {})[awardId] || 0) + 1);
        t.set(F.doc(F.collection(fs, "users", uid, "history")), { type: "award", amount: 0, reason: label, balance: u.sp || 0, by, at: F.serverTimestamp() });
      });
    },
    async redeemTicket(uid, day, by) {
      const uRef = F.doc(fs, "users", uid), gRef = F.doc(fs, "users", uid, "gacha", String(day));
      return F.runTransaction(fs, async t => {
        const [us, gs] = [await t.get(uRef), await t.get(gRef)];
        if (!gs.exists() || !gs.data().ticket) throw fail("ticket-bad");
        if (gs.data().redeemed) throw fail("ticket-used");
        const u = us.data(), amt = gs.data().ticket, balance = (u.sp || 0) + amt;
        const upd = ["sp", balance, "earned", (u.earned || 0) + amt];
        if (balance === 777) upd.push(new F.FieldPath("stats", "lucky7"), 1);
        t.update(uRef, ...upd);
        t.update(gRef, { redeemed: true });
        t.set(F.doc(F.collection(fs, "users", uid, "history")), { type: "grant", amount: amt, reason: `ガチャ引換券 ${amt} SP`, balance, by, at: F.serverTimestamp() });
        return { balance };
      });
    },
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
        if (balance === 777) upd.push(new F.FieldPath("stats", "lucky7"), 1);
        t.update(ref, ...upd);
        t.set(F.doc(F.collection(fs, "users", uid, "history")), {
          type: sp > 0 ? "grant" : "fix", amount: sp, reason: String(reason).trim().slice(0, 40), balance, by, at: F.serverTimestamp(),
        });
        return { balance };
      });
    },
    async exchange(uid, sp, evName, by, cap) {
      const ref = F.doc(fs, "users", uid);
      return F.runTransaction(fs, async t => {
        const s = await t.get(ref); if (!s.exists()) throw fail("no-member");
        const p = s.data(); const { k, used } = checkExchange(p, sp, evName, cap);
        const balance = p.sp - sp, chips = sp * CHIPS_PER_SP;
        const upd = ["sp", balance, new F.FieldPath("exchanged", k), used + sp, new F.FieldPath("stats", "exchange"), ((p.stats || {}).exchange || 0) + 1];
        if (balance === 777) upd.push(new F.FieldPath("stats", "lucky7"), 1);
        t.update(ref, ...upd);
        t.set(F.doc(F.collection(fs, "users", uid, "history")), {
          type: "exchange", amount: -sp, chips, reason: evName.trim().slice(0, 40), balance, by, at: F.serverTimestamp(),
        });
        return { balance, chips };
      });
    },

    /* イベント */
    watchEvents(cb) {
      const q = F.query(F.collection(fs, "events"), F.orderBy("date", "desc"), F.limit(300));
      return F.onSnapshot(q, s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => cb([]));
    },
    watchEntries(eid, cb) {
      const q = F.query(F.collection(fs, "events", eid, "entries"), F.orderBy("at", "asc"));
      return F.onSnapshot(q, s => cb(s.docs.map(d => ({ uid: d.id, ...d.data(), at: ms(d.data().at) }))), () => cb([]));
    },
    async saveEvent(id, d) {
      const e = cleanEvent(d);
      if (id) { await F.updateDoc(F.doc(fs, "events", id), e); return id; }
      const r = await F.addDoc(F.collection(fs, "events"), { ...e, createdAt: F.serverTimestamp() }); return r.id;
    },
    deleteEvent: id => F.deleteDoc(F.doc(fs, "events", id)),
    async apply(eid, uid) {
      const p = toProfile(await F.getDoc(F.doc(fs, "users", uid)));
      await F.setDoc(F.doc(fs, "events", eid, "entries", uid), { name: p.name, at: F.serverTimestamp(), checkedIn: false });
    },
    cancel: (eid, uid) => F.deleteDoc(F.doc(fs, "events", eid, "entries", uid)),
    async checkIn(eid, uid, by) {
      const evRef = F.doc(fs, "events", eid), uRef = F.doc(fs, "users", uid), xRef = F.doc(fs, "events", eid, "entries", uid);
      return F.runTransaction(fs, async t => {
        const [es, us, xs] = [await t.get(evRef), await t.get(uRef), await t.get(xRef)];
        if (!es.exists()) throw fail("no-ev"); if (!us.exists()) throw fail("no-member");
        if (xs.exists() && xs.data().checkedIn) throw fail("already-in");
        const u = us.data(), gs = checkInGrants(u, es.data().name), r = applyGrants(u, gs);
        if (xs.exists()) t.update(xRef, { checkedIn: true, checkedAt: F.serverTimestamp() });
        else t.set(xRef, { name: u.name, at: F.serverTimestamp(), checkedIn: true, checkedAt: F.serverTimestamp(), walkin: true });
        t.update(uRef, { sp: r.sp, earned: r.earned, stats: r.stats, attended: F.arrayUnion(eid) });
        r.hist.forEach(h => t.set(F.doc(F.collection(fs, "users", uid, "history")), { ...h, by, at: F.serverTimestamp() }));
        return { balance: r.sp, granted: gs };
      });
    },
    async saveResults(eid, placements, by) {
      const evRef = F.doc(fs, "events", eid);
      const n = (await F.getDocs(F.query(F.collection(fs, "events", eid, "entries"), F.where("checkedIn", "==", true)))).size;
      return F.runTransaction(fs, async t => {
        const es = await t.get(evRef); if (!es.exists()) throw fail("no-ev");
        const ev = es.data(); if (ev.resultsAt) throw fail("already-results");
        const users = [];
        for (const pl of placements) users.push([pl, await t.get(F.doc(fs, "users", pl.uid))]);
        const named = [];
        for (const [{ uid, place }, us] of users) {
          if (!us.exists()) continue;
          const u = us.data(), r = applyGrants(u, placeGrants(place, ev.name));
          t.update(us.ref, { sp: r.sp, earned: r.earned, stats: r.stats, results: F.arrayUnion({ eid, ev: ev.name, date: ev.date, place, n }) });
          r.hist.forEach(h => t.set(F.doc(F.collection(fs, "users", uid, "history")), { ...h, by, at: F.serverTimestamp() }));
          t.set(F.doc(fs, "events", eid, "entries", uid), { place }, { merge: true });
          named.push({ uid, place, name: u.name });
        }
        t.update(evRef, { status: "done", resultsAt: F.serverTimestamp(), results: named });
      });
    },
  };
}

export const api = isDemo ? demoApi() : await firebaseApi();
