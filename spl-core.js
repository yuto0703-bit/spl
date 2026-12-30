/* =====================================================================
   SPL 会員システムのデータ処理
   Firebase（本番）とデモモード（この端末だけに保存）の2通りで動きます。
   画面側はどちらでも同じ関数を呼ぶだけです。
   ===================================================================== */
import { itemOf, POOL } from "./spl-gacha.js";
import { FIREBASE_CONFIG, WELCOME_SP, CHIPS_PER_SP, MAX_SP_PER_EVENT, TIERS, GRANT_PRESETS, EVENT_KINDS, RANKED, EARLY_SP, FULL_SP } from "./spl-config.js";

/* ランク（★つき） */
const STAT_KEYS = ["join", "first", "win1", "win2", "win3", "top8", "bigwin", "invite", "help", "exchange", "lucky7"];
export function statsOf(p) { const s = {}; for (const k of STAT_KEYS) s[k] = (p && p.stats && p.stats[k]) || 0; return s; }
export const STEPS = TIERS.flatMap(t => t.stars.map((min, i) => ({ id: t.id, name: t.name, star: t.hidden ? 0 : i + 1, min, hidden: !!t.hidden })))
  .map((x, i) => ({ ...x, idx: i }));
/* ===== レベル（累計SPで上がる。下がらない）=====
   Lv.10までは1レベル100SP、Lv.11からは 15×n×(n−1) の伸び方。Lv.99の次は ★Lv.1 からもう一周 */
export const LV_MAX = 99;
export function lvNeed(n) { return n <= 1 ? 0 : n <= 10 ? 100 * (n - 1) : 900 + 15 * (n * (n - 1) - 90); }
export const LV_CYCLE = lvNeed(LV_MAX) + 100; // ★1周に必要なSP
export function levelOf(x) {
  const earned = Math.max(0, (x && typeof x === "object" ? x.earned : x) || 0);
  const star = Math.floor(earned / LV_CYCLE), rest = earned - star * LV_CYCLE;
  let lv = 1; while (lv < LV_MAX && lvNeed(lv + 1) <= rest) lv++;
  const next = lv < LV_MAX ? lvNeed(lv + 1) : LV_CYCLE, base = lvNeed(lv);
  return { lv, star, rest, base, next, toNext: next - rest, ratio: Math.min(1, (rest - base) / Math.max(1, next - base)),
    band: Math.min(9, Math.floor(lv / 10)), label: (star ? "★" + star + " " : "") + "Lv." + lv };
}
// レベルアップのごほうびチケット（そのレベルに届いたらもらえる）。lv-n＝ガチャチケット、lvr-n＝RR以上確定（5の倍数）、lvs-50＝SR以上確定
export function levelTicketIds(x, kind) {
  const L = levelOf(x), top = L.star > 0 ? LV_MAX : L.lv, out = [];
  if (kind === "t") for (let n = 2; n <= top; n++) out.push("lv-" + n);
  if (kind === "r") for (let n = 5; n <= top; n += 5) out.push("lvr-" + n);
  if (kind === "s" && top >= 50) out.push("lvs-50");
  return out;
}

/* LEGEND：RUBY＋県・全国大会で8位以内、または「殿堂入り」 */
const RUBY_MIN = (TIERS.find(t => t.id === "ruby") || { stars: [Infinity] }).stars[0];
export const LEGEND = { id: "legend", name: "LEGEND", star: 0, min: Infinity, hidden: true, idx: STEPS.length };
export function isLegend(p) {
  if (!p || typeof p !== "object") return false;
  return ((p.awards || {})["aw-dendo"] || 0) > 0 || (rpBestOf(p) >= RUBY_MIN && ((p.stats || {}).bigwin || 0) > 0);
}
/* ===== ランクマッチ（RP） ===== */
export { RANKED };
export const rpOf = p => (p && typeof p.rp === "number" ? p.rp : RANKED.startRp);
export const rpBestOf = p => Math.max(rpOf(p), (p && p.rpBest) || RANKED.startRp);
const majorOf = rp => { let i = 0; TIERS.forEach((t, k) => { if (rp >= t.stars[0]) i = k; }); return i; };
// 最後のチップ → RPの増減（上限・生存ボーナス・練習会の倍率こみ）
export function rpDelta(chips, ev) {
  const start = (ev && ev.chips) || RANKED.startChips, mult = ev && ev.kind === "practice" ? RANKED.practiceMult : 1;
  // スタートと同じだけ増えたら +100 RP（何点・何コインで始めても同じ動き方）
  const d = Math.round(((chips - start) / start) * RANKED.rpPerStart * mult + (chips > 0 ? RANKED.survive : 0));
  return Math.max(-RANKED.cap, Math.min(RANKED.cap, d));
}
// 1回のランクマッチの結果を会員に反映（大きいランクの区切りは1回だけ耐える）
export function applyRanked(u, chips, ev, eid, isTop, n, round) {
  const before = rpOf(u);
  let after = Math.max(RANKED.startRp, before + rpDelta(chips, ev)), hold = u.rpHold || "";
  const tb = majorOf(before), ta = majorOf(after);
  if (ta < tb) { if (hold !== TIERS[tb].id) { after = TIERS[tb].stars[0]; hold = TIERS[tb].id; } }
  else if (ta > tb || after >= TIERS[ta].stars[1]) hold = ""; // 昇格するか★2まで戻ったら、また1回耐えられる
  const d = after - before, raw = rpDelta(chips, ev); // raw：下限や「耐える」をかける前の増減（称号の判定に使う）
  const s = { games: 0, plus: 0, streak: 0, bestStreak: 0, top: 0, dark: 0, maxGain: 0, minus: 0, ...(u.rps || {}) };
  s.games++; if (d > 0) s.plus += d;
  if (raw >= 0) { s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); } else { s.streak = 0; s.minus++; }
  if (isTop) { s.top++; if (tb <= 1) s.dark++; }
  s.maxGain = Math.max(s.maxGain, d);
  const rpLog = [...(u.rpLog || []), { eid, ev: ev.name || "", date: ev.date || "", chips, n: n || 0, d, rp: after, ...(round ? { r: round } : {}) }].slice(-60);
  return { rp: after, rpBest: Math.max(rpBestOf(u), after), rpHold: hold, rps: s, rpLog, d };
}
/* 1日を何戦かに分ける（各戦ごとに精算。RPは各戦ごとに動く） */
export const ROUND_NAMES = { 1: ["本戦"], 2: ["前半戦", "後半戦"], 3: ["前半戦", "中盤戦", "後半戦"] };
export const roundsOf = ev => (ev && ev.ranked && [2, 3].includes(ev.rounds) ? ev.rounds : 1);
export const roundNames = ev => ROUND_NAMES[roundsOf(ev)];
// 入力の形をそろえる：rc＝各戦の最後のチップ（出なかった戦は null）
export function roundChips(pl, ev) {
  const R = roundsOf(ev), src = Array.isArray(pl.rc) ? pl.rc : typeof pl.chips === "number" ? [pl.chips] : [];
  return Array.from({ length: R }, (_, i) => (typeof src[i] === "number" && src[i] >= 0 ? Math.floor(src[i]) : null));
}
// その日の順位の目安：各戦のRPの合計（上限・練習会の倍率こみ）
// 途中で抜けた：1戦でも出たあと、残りの戦に出なかった（遅れて来ただけなら当てはまらない）
export const leftEarly = rc => Array.isArray(rc) && rc.some((v, i) => v !== null && rc.slice(i + 1).some(w => w === null));
// 終わった大会に、あとから途中抜けのルールを当てはめる（プラスを半分に。1,000より下げない）
function fixLeftUser(u, r, ev, eid) {
  const old = rpOf(u), rp = Math.max(RANKED.startRp, old - Math.ceil(r.rp / 2)), real = old - rp;
  const rpLog = [...(u.rpLog || []), { eid, ev: ev.name || "", date: ev.date || "", chips: null, n: (r.n || 0), d: -real, rp, left: true }].slice(-60);
  const results = (u.results || []).map(x => (x.eid === eid ? { ...x, rp: (x.rp || 0) - real } : x));
  return { patch: { rp, rpBest: (u.rpBest || 0) === old ? rp : Math.max(rp, u.rpBest || rp), rpLog, results }, real };
}
export const leftToFix = ev => (ev && ev.ranked && !ev.leftFixed ? (ev.results || []).filter(r => leftEarly(r.rc) && (r.rp || 0) > 0) : []);
export const dayRp = (rc, ev) => rc.reduce((a, c) => a + (c === null ? 0 : rpDelta(c, ev)), 0);
// 1日分（全部の戦）をまとめて反映。tops[i]＝その戦のチップ1位の点数
export function applyRankedDay(u, rc, ev, eid, tops, n) {
  const names = roundNames(ev), R = names.length;
  let cur = { ...u }, d = 0, played = 0;
  const ds = rc.map((c, i) => {
    if (c === null) return null;
    const rk = applyRanked(cur, c, ev, eid, c === tops[i], n, R > 1 ? names[i] : "");
    const { d: x, ...patch } = rk; cur = { ...cur, ...patch }; d += x; played++; return x;
  });
  if (!played) return null;
  // 勝ち逃げ：途中で抜けた日は、その日のプラスを半分に（マイナスはそのまま）
  if (leftEarly(rc) && d > 0) {
    const cut = Math.ceil(d / 2), rp = Math.max(RANKED.startRp, cur.rp - cut), real = cur.rp - rp;
    const rpLog = [...(cur.rpLog || []), { eid, ev: ev.name || "", date: ev.date || "", chips: null, n: n || 0, d: -real, rp, left: true }].slice(-60);
    cur = { ...cur, rp, rpBest: Math.max(rpBestOf(u), rp), rpLog }; d -= real;
  }
  return { rp: cur.rp, rpBest: cur.rpBest, rpHold: cur.rpHold, rps: cur.rps, rpLog: cur.rpLog, d, ds };
}
// 結果に残す形：1戦なら chips、何戦かなら rc（各戦のチップ）と rs（各戦のRP）。rp は1日の合計
export function rankedFields(rc, rk) {
  return rc.length === 1 ? { chips: rc[0], rp: rk.d } : { rc, rs: rk.ds, rp: rk.d };
}
// 「248点 → +29RP」や「前半 0点 ・ 中盤 320点 … → +12RP」の文
export function rankedText(x, fmt = v => v.toLocaleString("ja-JP")) {
  const sg = v => (v >= 0 ? "+" : "") + v;
  if (typeof x.chips === "number") return `${fmt(x.chips)}点 → ${sg(x.rp)} RP`;
  if (!Array.isArray(x.rc)) return "";
  const nm = ROUND_NAMES[x.rc.length] || [];
  return x.rc.map((c, i) => `${(nm[i] || "").replace("戦", "")} ${c === null ? "—" : fmt(c) + "点"}`).join(" ・ ") + ` → 合計 ${sg(x.rp)} RP`;
}
export const roundTops = (pls, ev) => Array.from({ length: roundsOf(ev) }, (_, i) => Math.max(-1, ...pls.map(p => { const v = roundChips(p, ev)[i]; return v === null ? -1 : v; })));
// 会員（プロフィール）かRPを渡すとランクを返す
export function tierOf(x) {
  if (isLegend(x)) return { ...LEGEND, next: null, label: "LEGEND" };
  const v = x && typeof x === "object" ? rpOf(x) : (typeof x === "number" ? x : RANKED.startRp);
  let cur = STEPS[0];
  for (const st of STEPS) if (v >= st.min) cur = st;
  const next = STEPS.slice(cur.idx + 1).find(x => !x.hidden) || null; // 隠しランクは予告しない
  return { ...cur, next, label: stepLabel(cur) };
}
export function stepLabel(st) { return st.star ? `${st.name}★${st.star}` : st.name; }
export function starStr(st) { return st.id === "legend" ? "✦" : st.star ? "★".repeat(st.star) + "☆".repeat(3 - st.star) : "◆"; }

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
  if (typeof d.hidePulls === "boolean") out.hidePulls = d.hidePulls; // ガチャの当たりをみんなに見せない
  if (typeof d.tPlate === "string" && /^[a-z0-9-]{0,24}$/.test(d.tPlate)) out.tPlate = d.tPlate; // ネームプレート
  return out;
}

/* イベント */
// ランクマッチの日はSPのチップ交換なし（全員同じチップで始めるため）
// 受付で渡すチップ：ランクマッチはスタートのチップ、それ以外は基本のチップ（なければ 0）
export const baseChipsOf = ev => (!ev ? 0 : ev.ranked ? ev.chips || RANKED.startChips : Number.isInteger(ev.baseChips) ? ev.baseChips : 0);
export function capOf(ev) { return ev && ev.ranked ? 0 : ev && Number.isInteger(ev.maxSp) ? ev.maxSp : MAX_SP_PER_EVENT; }
export function cleanEvent(d) {
  return {
    name: String(d.name || "").trim().slice(0, 40),
    date: String(d.date || "").slice(0, 16),
    place: String(d.place || "").trim().slice(0, 40),
    capacity: Math.max(0, Math.min(500, parseInt(d.capacity, 10) || 0)),
    note: String(d.note || "").trim().slice(0, 300),
    status: ["open", "closed", "done"].includes(d.status) ? d.status : "open",
    kind: EVENT_KINDS.some(k => k.id === d.kind) ? d.kind : "campus",
    ranked: !!d.ranked,
    chips: Math.max(10, Math.min(1000000, parseInt(d.chips, 10) || RANKED.startChips)),
    rounds: [1, 2, 3].includes(+d.rounds) ? +d.rounds : 1,      // 何戦に分けるか
    levels: Math.max(1, Math.min(12, parseInt(d.levels, 10) || 5)), // 1戦あたりのブラインドのレベル数（表示用）
    // 基本のチップ：全員に無料で配る点数（0 = なし。ランクマッチの日はスタートのチップを使う）
    baseChips: d.ranked ? 0 : Math.max(0, Math.min(1000000, parseInt(d.baseChips, 10) || 0)),
    // チップ交換の上限SP（空なら標準の MAX_SP_PER_EVENT、0なら交換なし）
    maxSp: d.maxSp === "" || d.maxSp == null || isNaN(parseInt(d.maxSp, 10)) ? null : Math.max(0, Math.min(100000, parseInt(d.maxSp, 10))),
  };
}
const preset = key => GRANT_PRESETS.find(g => g.key === key);
export const kindOf = ev => EVENT_KINDS.find(k => k.id === (ev && ev.kind)) || EVENT_KINDS.find(k => k.id === "campus") || EVENT_KINDS[0];
/* 受付で付けるSP：イベントの種類の参加SP、はじめての人には「はじめての参加」も */
// イベントの日の0時（日本時間）。これより前の申込が「事前申込」
export const eventDayStart = ev => { const d = String((ev && ev.date) || "").slice(0, 10); const t = Date.parse(d + "T00:00:00+09:00"); return isNaN(t) ? 0 : t; };
export const isEarly = (entry, ev) => !!(EARLY_SP > 0 && entry && !entry.walkin && entry.at != null && eventDayStart(ev) && (entry.at.toMillis ? entry.at.toMillis() : +entry.at) < eventDayStart(ev));
function checkInGrants(user, ev, entry) {
  const s = statsOf(user), out = [], k = kindOf(ev), f = preset("first");
  if (k.join > 0) out.push({ key: "join", sp: k.join, reason: `${k.label}に参加（${ev.name}）` });
  if (isEarly(entry, ev)) out.push({ key: "early", sp: EARLY_SP, reason: `事前申込ボーナス（${ev.name}）` });
  if (f && s.join + s.first === 0) out.push({ key: "first", sp: f.sp, reason: `${f.label}（${ev.name}）` });
  return out;
}
/* 順位で付けるSP：1〜3位と4〜8位（イベントの種類で変わる） */
function placeGrants(place, ev, rc) {
  const k = kindOf(ev), out = [];
  // 全戦参加ボーナス：2戦以上に分けたランクマッチで、全部の戦に出た人
  if (rc && rc.length > 1 && rc.every(v => v !== null)) out.push({ key: "full", sp: FULL_SP, reason: `全戦参加ボーナス（${ev.name}）` });
  const sp = place >= 1 && place <= 3 ? k.places[place - 1] || 0 : place >= 4 && place <= 8 ? k.top8 || 0 : 0;
  const key = place >= 1 && place <= 3 ? "win" + place : "top8";
  if (place >= 1 && place <= 8 && (sp > 0 || k.id !== "practice")) out.push({ key, sp, reason: `${k.label} ${place}位（${ev.name}）` });
  if (k.id === "major" && place >= 1 && place <= 8) out.push({ key: "bigwin", sp: 0, reason: "" });
  return out;
}
/* SPの付与をユーザーに適用し、履歴の内容を返す（デモと本番で共通） */
function applyGrants(user, grants) {
  let sp = user.sp || 0, earned = user.earned || 0; const stats = { ...(user.stats || {}) }; const hist = [];
  for (const g of grants) {
    sp += g.sp; earned += g.sp; stats[g.key] = (stats[g.key] || 0) + 1;
    if (sp === 777) stats.lucky7 = 1; // 隠し称号「ラッキー7」
    if (g.sp > 0) hist.push({ type: "grant", amount: g.sp, reason: g.reason, balance: sp });
  }
  return { sp, earned, stats, hist };
}

/* ガチャの記録（数字のID＝その日の1回、x〜＝かけら交換） */
export const SHARDS_NEED = 10;
const msOf = t => (t && t.toMillis ? t.toMillis() : typeof t === "number" ? t : Date.now());
function gachaList(pairs) {
  return pairs.map(([id, x]) => {
    id = String(id);
    if (/^x\d/.test(id)) return { id, day: null, ...x, at: msOf(x.at) };
    if (/^[tr]-\d+$/.test(id)) return { id, day: null, tk: id[0], stampDay: +id.slice(2), ...x, at: msOf(x.at) };
    const pm = /^p([tr])\d+-(.+)$/.exec(id); // プレゼントのチケット（p t|r 番号 - プレゼントID）
    const lm = /^lv([rs]?)-(\d+)$/.exec(id); // レベルアップのチケット
    const sm = /^sc([trsy])([1-3])-(\d+)$/.exec(id); // スクラッチのチケット（sc t|r|s|y 何マス目 - 週）
    if (sm) return { id, day: null, sc: +sm[3], ...(sm[1] === "y" ? { ev: "ny" } : { tk: sm[1] }), stampDay: Math.floor((msOf(x.at) + 9 * 3600e3) / 864e5), ...x, at: msOf(x.at) };
    const em = /^(xm|ny)-(\d{1,2})$/.exec(id); // 期間限定ガチャ（xm-回数・ny-回数。lv- と区別するため名前を決め打ち）
    if (em) return { id, day: null, ev: em[1], evN: +em[2], stampDay: Math.floor((msOf(x.at) + 9 * 3600e3) / 864e5), ...x, at: msOf(x.at) };
    if (lm) return { id, day: null, tk: lm[1] || "t", lvTicket: +lm[2], stampDay: Math.floor((msOf(x.at) + 9 * 3600e3) / 864e5), ...x, at: msOf(x.at) };
    if (pm) return { id, day: null, tk: pm[1], gift: pm[2], stampDay: Math.floor((msOf(x.at) + 9 * 3600e3) / 864e5), ...x, at: msOf(x.at) };
    return { id, day: +id, ...x, at: msOf(x.at) };
  }).sort((a, b) => (b.day || b.stampDay || 0) - (a.day || a.stampDay || 0));
}
/* かけら＝かぶりの数＋スタンプでもらった分−交換で使った分 */
/* かぶったときのかけら：レアなものほど多い */
export const SHARD_GAIN = { C: 1, R: 1, RR: 2, SR: 3, SSR: 5, ROYAL: 10 };
export const shardGainOf = id => SHARD_GAIN[(itemOf(id) || {}).r] || 1;
/* かけらで交換できるもの（いつものガチャの二つ名だけ）と、そのかけらの数 */
export const EX_COST = { C: 10, R: 20, RR: 30, SR: 50, SSR: 100 };
export const exchangeable = () => POOL.filter(x => EX_COST[x.r] && ["pre", "suf"].includes(x.kind));
/* 上のレア度は、ひとつ下のレア度の二つ名（いつものガチャ）をいくつか持っていると交換できるようになる */
export const EX_UNLOCK = { R: ["C", 10], RR: ["R", 5], SR: ["RR", 4], SSR: ["SR", 5] };
export function exUnlocked(owned) {
  const has = r => exchangeable().filter(x => x.r === r && owned.has(x.id)).length;
  const out = { C: { ok: true } };
  for (const [r, [need, n]] of Object.entries(EX_UNLOCK)) { const h = has(need); out[r] = { ok: h >= n, need, n, have: h }; }
  return out;
}
const ownedFromList = list => new Set(list.map(x => x.item).filter(Boolean));
export function shardsOf(list, stamps = []) {
  // 交換の記録 ex：true は前のしくみ（コモン10個）、数字はそのとき使ったかけらの数
  return list.filter(x => x.dup).reduce((a, x) => a + shardGainOf(x.item), 0) + stamps.reduce((a, x) => a + (x.shards || 0), 0)
    - list.filter(x => x.ex).reduce((a, x) => a + (x.ex === true ? SHARDS_NEED : +x.ex || 0), 0);
}
function stampList(pairs) { return pairs.map(([id, x]) => ({ day: +id, ...x, at: msOf(x.at) })).sort((a, b) => b.day - a.day); }
function stampDoc(cardNo, r) {
  const d = { card: cardNo, n: r.n, sp: r.sp };
  if (r.shards) d.shards = r.shards;
  if (r.ticket) d.ticket = r.ticket;
  if (r.items.length) d.items = r.items;
  return d;
}
function gachaDoc(r, at) {
  const d = { item: r.item.id, sp: r.sp };
  if (r.dup) d.dup = true;
  if (r.ticket) d.ticket = r.ticket;
  if (at) d.at = at;
  return d;
}

/* みんなの当たり：SR・SSRが出たら、ニックネームといっしょにみんなに見せる（設定で見せないこともできる） */
export const PULL_RARITIES = ["SR", "SSR", "ROYAL"];
function pullDoc(uid, name, g, r) { return { uid, name: cleanName(name), item: r.item.id, r: r.rarity.id, g: String(g) }; }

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
    "frozen": "このアカウントは凍結中です。運営に連絡してください。",
    "gift-closed": "このプレゼントの受け取り期間ではありません。",
    "gift-done": "このプレゼントはもう受け取っています。",
    "gift-venue": "このプレゼントは、大会の会場で受付をした人だけが受け取れます。",
    "over-limit": "この大会で交換できる上限を超えています。",
    "no-member": "会員が見つかりません。",
    "bad-amount": "SPの数が正しくありません。",
    "no-event": "大会名を入れてください。",
    "no-reason": "付与の理由を入れてください。",
    "already-in": "この人はもう受付済みです。",
    "gacha-done": "今日はもう回しました。また明日！",
    "scratch-done": "今週のスクラッチはもう削りました。また来週！",
    "ticket-used": "この引換券はもう使われています。",
    "ticket-bad": "この引換券は確認できませんでした（無効）。",
    "no-shards": "かけらが足りません。",
    "ex-locked": "そのレア度は、ひとつ下のレア度の二つ名をもう少し集めると交換できます。",
    "no-award": "特別賞を選んでください。",
    "stamp-done": "今日のスタンプはもう押しました。また明日！",
    "no-card": "いまはスタンプカードの期間ではありません。",
    "already-results": "この大会の結果はもう登録されています。",
    "event-closed": "このイベントは申し込みを締め切っています。",
    "no-ev": "イベントが見つかりません。",
    "bad-place": "順位の入力を確認してください（同じ順位が重なっています）。",
  };
  for (const k in map) if (c.includes(k)) return map[k];
  return "うまくいきませんでした（" + c + "）";
}
function fail(code) { const e = new Error(code); e.code = code; return e; }

/* お知らせ（ニュース）：運営が運営ページから出す */
export const NEWS_KINDS = { info: { icon: "📢", label: "お知らせ" }, update: { icon: "🆕", label: "アップデート" }, gift: { icon: "🎁", label: "プレゼント" }, event: { icon: "🃏", label: "大会" } };
export const NEWS_LINKS = { "": "なし", card: "会員証", events: "イベント", gacha: "ガチャ", gift: "プレゼントの受け取り", profile: "プロフィール" };
export function cleanNews(d) {
  return {
    kind: d.kind in NEWS_KINDS ? d.kind : "info",
    title: String(d.title || "").trim().slice(0, 40),
    body: String(d.body || "").trim().slice(0, 400),
    link: d.link in NEWS_LINKS ? d.link : "",
  };
}

/* プレゼント：from〜to は日本時間の日の番号。t＝ガチャチケット、r＝RR以上確定チケットの枚数（0〜10）、sp＝SP（0〜1000） */
export const GIFT_MAX_TICKETS = 10, GIFT_MAX_SP = 1000;
export function cleanGift(d) {
  const n = v => Math.max(0, Math.min(GIFT_MAX_TICKETS, parseInt(v, 10) || 0));
  const from = parseInt(d.from, 10) || 0, to = Math.max(from, parseInt(d.to, 10) || from);
  const sp = Math.max(0, Math.min(GIFT_MAX_SP, parseInt(d.sp, 10) || 0));
  const ev = /^[A-Za-z0-9_-]{1,40}$/.test(d.ev || "") ? d.ev : ""; // ev：この大会で受付をした人だけが受け取れる
  return { label: String(d.label || "プレゼント").trim().slice(0, 30), from, to, t: n(d.t), r: n(d.r), sp, ev };
}
const newGiftId = () => "g" + Date.now().toString(36);
// プレゼントでもらえるチケットのID（ガチャの記録のID）
export function giftTicketIds(g, kind) { return Array.from({ length: g[kind] || 0 }, (_, i) => `p${kind}${i + 1}-${g.id}`); }

/* アカウントの状態：flag が "warn"（警告）/ "ban"（凍結）。凍結中はガチャ・スタンプ・SP交換ができない */
export const isFrozen = p => !!p && p.flag === "ban";
// 同じ端末でログインしたことのある他のアカウント（端末のブラウザに記録）
const DEV_KEY = "spl-dev";
export function deviceOthers(uid) {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(DEV_KEY)) || []; } catch {}
  if (!Array.isArray(list)) list = [];
  if (!list.includes(uid)) { list.push(uid); list = list.slice(-20); try { localStorage.setItem(DEV_KEY, JSON.stringify(list)); } catch {} }
  return list.filter(x => x !== uid).slice(-19);
}
// 会員どうしのつながり（同じ端末）をまとめる：uid → そのグループの他の uid
export function deviceGroups(members) {
  const par = {}, find = x => (par[x] ??= x) === x ? x : (par[x] = find(par[x]));
  const ids = new Set(members.map(m => m.uid));
  members.forEach(m => (m.devs || []).forEach(o => { if (ids.has(o)) par[find(m.uid)] = find(o); }));
  const g = {};
  members.forEach(m => (g[find(m.uid)] ||= []).push(m.uid));
  const out = {};
  Object.values(g).filter(a => a.length > 1).forEach(a => a.forEach(u => (out[u] = a.filter(x => x !== u))));
  return out;
}

function checkExchange(p, sp, evName, cap = MAX_SP_PER_EVENT) {
  if (isFrozen(p)) throw fail("frozen");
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
  const db = Object.assign({ users: {}, history: {}, session: null, admins: {}, events: {}, entries: {}, gacha: {}, stamps: {}, scratch: {}, giftDefs: {}, gifts: {}, news: {}, pulls: {} }, load());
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
    async reportDevice(uid, others) { const u = db.users[uid]; if (!u) return; u.devs = others.slice(0, 20); save(); },
    /* プレゼント（運営が配布期間とチケット枚数を決める） */
    watchGiftDefs(cb) { const f = () => cb(Object.entries(db.giftDefs).map(([id, g]) => ({ id, ...g })).sort((a, b) => b.from - a.from)); subs.add(f); later(f); return () => subs.delete(f); },
    async saveGift(id, d) { const g = cleanGift(d); id ||= newGiftId(); db.giftDefs[id] = { ...(db.giftDefs[id] || {}), ...g }; save(); return id; },
    async deleteGift(id) { delete db.giftDefs[id]; save(); },
    watchPulls(cb) { const f = () => cb(Object.entries(db.pulls || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => b.at - a.at).slice(0, 20)); subs.add(f); later(f); return () => subs.delete(f); },
    async postPull(uid, name, g, r) {
      if (!PULL_RARITIES.includes(r.rarity.id) || !(db.gacha[uid] || {})[g]) return;
      (db.pulls ||= {})[uid + "_" + g] = { ...pullDoc(uid, name, g, r), at: Date.now() }; save();
    },
    async hideMyPulls(uid) { for (const [id, x] of Object.entries(db.pulls || {})) if (x.uid === uid) delete db.pulls[id]; save(); },
    watchNews(cb) { const f = () => cb(Object.entries(db.news || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => b.at - a.at).slice(0, 30)); subs.add(f); later(f); return () => subs.delete(f); },
    async postNews(d, by) { const id = "n" + Date.now().toString(36); (db.news ||= {})[id] = { ...cleanNews(d), by, at: Date.now() }; save(); return id; },
    async deleteNews(id) { delete db.news[id]; save(); },
    watchMyGifts(uid, cb) { const f = () => cb(Object.keys(db.gifts[uid] || {})); subs.add(f); later(f); return () => subs.delete(f); },
    async claimGift(uid, id, today) {
      if (isFrozen(db.users[uid])) throw fail("frozen");
      const g = db.giftDefs[id]; if (!g || today < g.from || today > g.to) throw fail("gift-closed");
      const mine = (db.gifts[uid] ||= {}); if (mine[id]) throw fail("gift-done");
      if (g.ev && !(db.users[uid].attended || []).includes(g.ev)) throw fail("gift-venue");
      mine[id] = { at: Date.now() };
      if (g.sp > 0) { const u = db.users[uid]; u.sp += g.sp; u.earned += g.sp; addHist(uid, { type: "gift", amount: g.sp, reason: `🎁 ${g.label}`, balance: u.sp }); }
      save();
    },
    async setFlag(uid, flag, note, by) {
      const u = db.users[uid]; if (!u) throw fail("no-member");
      u.flag = flag || ""; u.flagNote = String(note || "").trim().slice(0, 60);
      addHist(uid, { type: "flag", amount: 0, reason: flag === "ban" ? "アカウント凍結" : flag === "warn" ? "運営から警告" : "凍結・警告を解除", balance: u.sp, by }); save();
    },
    async isAdmin(uid) { return !!db.admins[uid]; },
    async listMembers() { return Object.values(db.users).filter(u => u.name).map(u => profile(u.uid)).sort((a, b) => b.createdAt - a.createdAt); },
    async rpRanking(max = 50) { return Object.values(db.users).filter(u => u.name && typeof u.rp === "number").sort((a, b) => b.rp - a.rp).slice(0, max).map(u => profile(u.uid)); },
    async getMember(uid) { return profile(uid); },
    watchGacha(uid, cb) {
      const f = () => cb(gachaList(Object.entries(db.gacha[uid] || {}))); subs.add(f); later(f); return () => subs.delete(f);
    },
    async getGacha(uid) { return gachaList(Object.entries(db.gacha[uid] || {})); },
    async drawGacha(uid, day, r) {
      if (isFrozen(db.users[uid])) throw fail("frozen");
      const g = (db.gacha[uid] ||= {}); if (g[day]) throw fail("gacha-done");
      g[day] = gachaDoc(r, Date.now());
      if (r.sp > 0) { const u = db.users[uid]; u.sp += r.sp; u.earned += r.sp; addHist(uid, { type: "gacha", amount: r.sp, reason: "デイリーガチャ", balance: u.sp }); }
      save();
    },
    async drawEvent(uid, id, cost, r, label) {
      if (isFrozen(db.users[uid])) throw fail("frozen");
      const u = db.users[uid], g = (db.gacha[uid] ||= {});
      if (g[id]) throw fail("ticket-used");
      if ((u.sp || 0) < cost) throw fail("not-enough");
      g[id] = gachaDoc(r, Date.now());
      if (cost > 0) { u.sp -= cost; addHist(uid, { type: "gacha", amount: -cost, reason: label, balance: u.sp }); }
      save();
    },
    watchStamps(uid, cb) { const f = () => cb(stampList(Object.entries(db.stamps[uid] || {}))); subs.add(f); later(f); return () => subs.delete(f); },
    /* スクラッチチャンス（週に1枚） */
    // デモだけ：今週のスクラッチを消して、もう1枚削れるようにする
    // デモだけ：新春ガチャを最初から（記録を消して、SPを600に戻す）
    async demoResetEv(uid, evId) {
      const g = db.gacha[uid] || {};
      for (const k of Object.keys(g)) if (k.startsWith(evId + "-") || /^scy/.test(k)) delete g[k];
      const u = db.users[uid]; if (u) u.sp = Math.max(u.sp || 0, 600);
      save();
    },
    async demoResetScratch(uid, wk) { const m = (db.scratch || {})[uid]; if (m) delete m[wk]; save(); },
    watchScratch(uid, cb) { const f = () => cb(Object.entries((db.scratch || {})[uid] || {}).map(([wk, x]) => ({ wk: +wk, ...x }))); subs.add(f); later(f); return () => subs.delete(f); },
    async saveScratch(uid, wk, r) {
      if (isFrozen(db.users[uid])) throw fail("frozen");
      const m = ((db.scratch ||= {})[uid] ||= {}); if (m[wk]) throw fail("scratch-done");
      m[wk] = { p: r.p, sp: r.sp, c: r.c, at: Date.now() };
      if (r.sp > 0) { const u = db.users[uid]; u.sp += r.sp; u.earned += r.sp; addHist(uid, { type: "scratch", amount: r.sp, reason: "お年玉スクラッチ", balance: u.sp }); }
      save();
    },
    async getStamps(uid) { return stampList(Object.entries(db.stamps[uid] || {})); },
    async pressStamp(uid, day, cardNo, r) {
      if (isFrozen(db.users[uid])) throw fail("frozen");
      const st = (db.stamps[uid] ||= {}); if (st[day]) throw fail("stamp-done");
      st[day] = { ...stampDoc(cardNo, r), at: Date.now() };
      if (r.sp > 0) { const u = db.users[uid]; u.sp += r.sp; u.earned += r.sp; addHist(uid, { type: "stamp", amount: r.sp, reason: `スタンプ ${r.n}マス目`, balance: u.sp }); }
      save();
    },
    async drawTicket(uid, id, r) {
      if (isFrozen(db.users[uid])) throw fail("frozen");
      const g = (db.gacha[uid] ||= {}); if (g[id]) throw fail("ticket-used");
      g[id] = gachaDoc(r, Date.now());
      if (r.sp > 0) { const u = db.users[uid]; u.sp += r.sp; u.earned += r.sp; addHist(uid, { type: "gacha", amount: r.sp, reason: "ガチャチケット", balance: u.sp }); }
      save();
    },
    async exchangeShards(uid, item) {
      if (isFrozen(db.users[uid])) throw fail("frozen");
      const g = (db.gacha[uid] ||= {}); const st = shardsOf(gachaList(Object.entries(g)), stampList(Object.entries(db.stamps[uid] || {})));
      const x = exchangeable().find(p => p.id === item); if (!x) throw fail("no-shards");
      if (!exUnlocked(ownedFromList(gachaList(Object.entries(g))))[x.r].ok) throw fail("ex-locked");
      const cost = EX_COST[x.r]; if (st < cost) throw fail("no-shards");
      g["x" + Date.now()] = { item, ex: cost, at: Date.now() }; save();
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
      const gs = checkInGrants(u, ev, x), r = applyGrants(u, gs);
      ents[uid] = { ...(x || { name: u.name, at: Date.now(), walkin: true }), checkedIn: true, checkedAt: Date.now() };
      Object.assign(u, { sp: r.sp, earned: r.earned, stats: r.stats, attended: [...new Set([...(u.attended || []), eid])] });
      r.hist.forEach(h => addHist(uid, { ...h, by }));
      save(); return { balance: r.sp, granted: gs };
    },
    async fixLeft(eid) {
      const ev = db.events[eid]; if (!ev || !ev.resultsAt) throw fail("no-ev");
      for (const r of leftToFix(ev)) {
        const u = db.users[r.uid]; if (!u) continue;
        const { patch, real } = fixLeftUser(u, r, ev, eid); Object.assign(u, patch);
        r.rp -= real; if (db.entries[eid] && db.entries[eid][r.uid]) db.entries[eid][r.uid].rp = r.rp;
      }
      ev.leftFixed = true; save();
    },
    async saveResults(eid, placements, by) {
      const ev = db.events[eid]; if (!ev) throw fail("no-ev"); if (ev.resultsAt) throw fail("already-results");
      const n = Object.values(db.entries[eid] || {}).filter(x => x.checkedIn).length;
      const tops = ev.ranked ? roundTops(placements, ev) : null, rkMap = {};
      for (const pl of placements) {
        const { uid, place } = pl, u = db.users[uid]; if (!u) continue;
        const rc = ev.ranked ? roundChips(pl, ev) : null;
        const r = applyGrants(u, placeGrants(place, ev, rc));
        const res = { eid, ev: ev.name, date: ev.date, place, n };
        const rk = rc ? applyRankedDay(u, rc, ev, eid, tops, n) : null;
        const rx = rk ? rankedFields(rc, rk) : {};
        Object.assign(res, rx);
        Object.assign(u, { sp: r.sp, earned: r.earned, stats: r.stats, results: [...(u.results || []), res] });
        if (rk) { const { d, ds, ...patch } = rk; Object.assign(u, patch); }
        r.hist.forEach(h => addHist(uid, { ...h, by }));
        if (db.entries[eid] && db.entries[eid][uid]) Object.assign(db.entries[eid][uid], { place, ...rx });
        rkMap[uid] = rx;
      }
      Object.assign(ev, { status: "done", resultsAt: Date.now(), results: placements.map(p => ({ uid: p.uid, place: p.place, ...(rkMap[p.uid] || {}), name: (db.users[p.uid] || {}).name || "" })) });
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
    async reportDevice(uid, others) { return F.updateDoc(F.doc(fs, "users", uid), { devs: others.slice(0, 20) }); },
    watchGiftDefs(cb) { return F.onSnapshot(F.collection(fs, "gifts"), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.from - a.from)), () => cb([])); },
    async saveGift(id, d) { const g = cleanGift(d); id ||= newGiftId(); await F.setDoc(F.doc(fs, "gifts", id), g, { merge: true }); return id; },
    async deleteGift(id) { return F.deleteDoc(F.doc(fs, "gifts", id)); },
    watchPulls(cb) { return F.onSnapshot(F.query(F.collection(fs, "pulls"), F.orderBy("at", "desc"), F.limit(20)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data(), at: msOf(d.data().at) }))), () => cb([])); },
    async postPull(uid, name, g, r) {
      if (!PULL_RARITIES.includes(r.rarity.id)) return;
      await F.setDoc(F.doc(fs, "pulls", uid + "_" + g), { ...pullDoc(uid, name, g, r), at: F.serverTimestamp() });
    },
    async hideMyPulls(uid) {
      const s = await F.getDocs(F.query(F.collection(fs, "pulls"), F.where("uid", "==", uid)));
      await Promise.all(s.docs.map(d => F.deleteDoc(d.ref)));
    },
    watchNews(cb) { return F.onSnapshot(F.query(F.collection(fs, "news"), F.orderBy("at", "desc"), F.limit(30)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data(), at: msOf(d.data().at) }))), () => cb([])); },
    async postNews(d, by) { const r = await F.addDoc(F.collection(fs, "news"), { ...cleanNews(d), by, at: F.serverTimestamp() }); return r.id; },
    async deleteNews(id) { return F.deleteDoc(F.doc(fs, "news", id)); },
    watchMyGifts(uid, cb) { return F.onSnapshot(F.collection(fs, "users", uid, "gifts"), s => cb(s.docs.map(d => d.id)), () => cb([])); },
    async claimGift(uid, id) {
      const ref = F.doc(fs, "users", uid, "gifts", id), uRef = F.doc(fs, "users", uid), gRef = F.doc(fs, "gifts", id);
      return F.runTransaction(fs, async t => {
        const [cs, us, gs] = [await t.get(ref), await t.get(uRef), await t.get(gRef)];
        if (cs.exists()) throw fail("gift-done");
        if (!gs.exists()) throw fail("gift-closed");
        const g = gs.data(), sp = g.sp || 0;
        if (g.ev && !((us.data() || {}).attended || []).includes(g.ev)) throw fail("gift-venue");
        t.set(ref, { at: F.serverTimestamp() });
        if (sp > 0) {
          const u = us.data(), balance = (u.sp || 0) + sp;
          t.update(uRef, { sp: balance, earned: (u.earned || 0) + sp, lastGift: id });
          t.set(F.doc(fs, "users", uid, "history", "gf-" + id), { type: "gift", amount: sp, reason: `🎁 ${g.label}`, balance, at: F.serverTimestamp() });
        }
      });
    },
    async setFlag(uid, flag, note, by) {
      const uRef = F.doc(fs, "users", uid);
      return F.runTransaction(fs, async t => {
        const us = await t.get(uRef); if (!us.exists()) throw fail("no-member");
        t.update(uRef, { flag: flag || "", flagNote: String(note || "").trim().slice(0, 60) });
        t.set(F.doc(F.collection(fs, "users", uid, "history")), { type: "flag", amount: 0, reason: flag === "ban" ? "アカウント凍結" : flag === "warn" ? "運営から警告" : "凍結・警告を解除", balance: us.data().sp || 0, by, at: F.serverTimestamp() });
      });
    },
    async listMembers() {
      const s = await F.getDocs(F.query(F.collection(fs, "users"), F.orderBy("createdAt", "desc"), F.limit(500)));
      return s.docs.map(toProfile);
    },
    async getMember(uid) { return toProfile(await F.getDoc(F.doc(fs, "users", uid))); },
    async rpRanking(max = 50) {
      const s = await F.getDocs(F.query(F.collection(fs, "users"), F.orderBy("rp", "desc"), F.limit(max)));
      return s.docs.map(toProfile).filter(Boolean);
    },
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
    async drawEvent(uid, id, cost, r, label) {
      const uRef = F.doc(fs, "users", uid), gRef = F.doc(fs, "users", uid, "gacha", id);
      return F.runTransaction(fs, async t => {
        const [us, gs] = [await t.get(uRef), await t.get(gRef)];
        if (gs.exists()) throw fail("ticket-used");
        const u = us.data(); if ((u.sp || 0) < cost) throw fail("not-enough");
        const balance = u.sp - cost;
        t.set(gRef, { ...gachaDoc(r), at: F.serverTimestamp() });
        if (cost <= 0) return; // 無料の回（新春ガチャの1回目）は記録だけ
        t.update(uRef, { sp: balance, lastEv: id });
        t.set(F.doc(fs, "users", uid, "history", "g" + id), { type: "gacha", amount: -cost, reason: label, balance, at: F.serverTimestamp() });
      });
    },
    watchScratch(uid, cb) {
      return F.onSnapshot(F.collection(fs, "users", uid, "scratch"), s => cb(s.docs.map(d => ({ wk: +d.id, ...d.data() }))), () => cb([]));
    },
    async saveScratch(uid, wk, r) {
      const uRef = F.doc(fs, "users", uid), cRef = F.doc(fs, "users", uid, "scratch", String(wk));
      return F.runTransaction(fs, async t => {
        const [us, cs] = [await t.get(uRef), await t.get(cRef)];
        if (cs.exists()) throw fail("scratch-done");
        t.set(cRef, { p: r.p, sp: r.sp, c: r.c, at: F.serverTimestamp() });
        if (r.sp <= 0) return;
        const u = us.data(), balance = (u.sp || 0) + r.sp;
        t.update(uRef, { sp: balance, earned: (u.earned || 0) + r.sp, lastScratch: String(wk) });
        t.set(F.doc(fs, "users", uid, "history", "sc" + wk), { type: "scratch", amount: r.sp, reason: "お年玉スクラッチ", balance, at: F.serverTimestamp() });
      });
    },
    watchStamps(uid, cb) {
      return F.onSnapshot(F.collection(fs, "users", uid, "stamps"), s => cb(stampList(s.docs.map(d => [d.id, d.data()]))), () => cb([]));
    },
    async getStamps(uid) { return stampList((await F.getDocs(F.collection(fs, "users", uid, "stamps"))).docs.map(d => [d.id, d.data()])); },
    async pressStamp(uid, day, cardNo, r) {
      const uRef = F.doc(fs, "users", uid), sRef = F.doc(fs, "users", uid, "stamps", String(day));
      return F.runTransaction(fs, async t => {
        const [us, ss] = [await t.get(uRef), await t.get(sRef)];
        if (ss.exists()) throw fail("stamp-done");
        const u = us.data(), balance = (u.sp || 0) + r.sp;
        t.set(sRef, { ...stampDoc(cardNo, r), at: F.serverTimestamp() });
        if (r.sp <= 0) return; // SPのないマス（チケット・かけら・二つ名）はスタンプだけ
        t.update(uRef, { sp: balance, earned: (u.earned || 0) + r.sp });
        t.set(F.doc(fs, "users", uid, "history", "s" + day), { type: "stamp", amount: r.sp, reason: `スタンプ ${r.n}マス目`, balance, at: F.serverTimestamp() });
      });
    },
    async drawTicket(uid, id, r) {
      const uRef = F.doc(fs, "users", uid), gRef = F.doc(fs, "users", uid, "gacha", id);
      return F.runTransaction(fs, async t => {
        const [us, gs] = [await t.get(uRef), await t.get(gRef)];
        if (gs.exists()) throw fail("ticket-used");
        t.set(gRef, { ...gachaDoc(r), at: F.serverTimestamp() });
        if (r.sp > 0) {
          const u = us.data(), balance = (u.sp || 0) + r.sp;
          t.update(uRef, { sp: balance, earned: (u.earned || 0) + r.sp, lastTicket: id });
          t.set(F.doc(fs, "users", uid, "history", "g" + id), { type: "gacha", amount: r.sp, reason: "ガチャチケット", balance, at: F.serverTimestamp() });
        }
      });
    },
    async exchangeShards(uid, item) {
      const list = await this.getGacha(uid);
      const x = exchangeable().find(p => p.id === item); if (!x) throw fail("no-shards");
      if (!exUnlocked(ownedFromList(list))[x.r].ok) throw fail("ex-locked");
      const cost = EX_COST[x.r];
      if (shardsOf(list, await this.getStamps(uid)) < cost) throw fail("no-shards");
      await F.setDoc(F.doc(fs, "users", uid, "gacha", "x" + Date.now()), { item, ex: cost, at: F.serverTimestamp() });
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
        const u = us.data(), gs = checkInGrants(u, es.data(), xs.exists() ? xs.data() : null), r = applyGrants(u, gs);
        if (xs.exists()) t.update(xRef, { checkedIn: true, checkedAt: F.serverTimestamp() });
        else t.set(xRef, { name: u.name, at: F.serverTimestamp(), checkedIn: true, checkedAt: F.serverTimestamp(), walkin: true });
        t.update(uRef, { sp: r.sp, earned: r.earned, stats: r.stats, attended: F.arrayUnion(eid) });
        r.hist.forEach(h => t.set(F.doc(F.collection(fs, "users", uid, "history")), { ...h, by, at: F.serverTimestamp() }));
        return { balance: r.sp, granted: gs };
      });
    },
    async fixLeft(eid) {
      const evRef = F.doc(fs, "events", eid);
      await F.runTransaction(fs, async t => {
        const es = await t.get(evRef); if (!es.exists()) throw fail("no-ev");
        const ev = es.data(); if (!ev.resultsAt) throw fail("no-ev");
        const todo = leftToFix(ev), users = [];
        for (const r of todo) users.push([r, await t.get(F.doc(fs, "users", r.uid))]);
        const results = (ev.results || []).map(x => ({ ...x }));
        for (const [r, us] of users) {
          if (!us.exists()) continue;
          const { patch, real } = fixLeftUser(us.data(), r, ev, eid);
          t.update(us.ref, patch);
          const x = results.find(y => y.uid === r.uid); if (x) x.rp -= real;
          t.set(F.doc(fs, "events", eid, "entries", r.uid), { rp: x ? x.rp : 0 }, { merge: true });
        }
        t.update(evRef, { results, leftFixed: true });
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
        const tops = ev.ranked ? roundTops(placements, ev) : null;
        for (const [pl, us] of users) {
          const { uid, place } = pl;
          if (!us.exists()) continue;
          const rc = ev.ranked ? roundChips(pl, ev) : null;
          const u = us.data(), r = applyGrants(u, placeGrants(place, ev, rc));
          const res = { eid, ev: ev.name, date: ev.date, place, n };
          const rk = rc ? applyRankedDay(u, rc, ev, eid, tops, n) : null;
          const rx = rk ? rankedFields(rc, rk) : {};
          Object.assign(res, rx);
          const upd = { sp: r.sp, earned: r.earned, stats: r.stats, results: F.arrayUnion(res) };
          if (rk) { const { d, ds, ...patch } = rk; Object.assign(upd, patch); }
          t.update(us.ref, upd);
          r.hist.forEach(h => t.set(F.doc(F.collection(fs, "users", uid, "history")), { ...h, by, at: F.serverTimestamp() }));
          t.set(F.doc(fs, "events", eid, "entries", uid), { place, ...rx }, { merge: true });
          named.push({ uid, place, name: u.name, ...rx });
        }
        t.update(evRef, { status: "done", resultsAt: F.serverTimestamp(), results: named });
      });
    },
  };
}

export const api = isDemo ? demoApi() : await firebaseApi();
