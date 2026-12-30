/* =====================================================================
   SPL デイリーガチャ（1日1回・無料）
   ・日本時間の0時に回せるようになります
   ・結果は「会員ID＋日付」で決まるので、ページを開き直しても変わりません
     （運営ページで引換券が本物か確かめるのにも使います）
   ・ガチャはお金では回せません。SPもお金や景品には換えられません
   ===================================================================== */

import { FIREBASE_CONFIG } from "./spl-config.js";

// レア度と出る確率（合計100）
export const RARITY = [
  { id: "C", name: "コモン", rate: 65, color: "#fff8f2" },
  { id: "R", name: "レア", rate: 22, color: "#7ab8ff" },
  { id: "RR", name: "ダブルレア", rate: 9, color: "#57e39c" },
  { id: "SR", name: "スーパーレア", rate: 3.5, color: "#c78bff" },
  { id: "SSR", name: "スーパースペシャルレア", rate: 0.5, color: "#ffe14a" },
  // ROYAL：期間限定ガチャの目玉だけ（いつものガチャには出ない）
  { id: "ROYAL", name: "ロイヤル", rate: 0, color: "#ff8fd0" },
];
// SSRが出たとき、さらにこの確率（%）でシークレット枠（0.5% × 20% ＝ 全体の0.1%）
export const SECRET_RATE = 20;

/* 景品
   kind: sp=SPがその場で増える / ticket=SP引換券（運営が確認して付与）/ pre=二つ名前半 / suf=二つ名後半
   （特別賞はガチャには入れず、運営が大会で贈ります → spl-titles.js の AWARDS）
   show: true のものだけ、手に入れる前から名前を見せる（ほかは？？？） */
const P = (r, kind, list, show = 0) => list.map((x, i) => ({ id: x[0], name: x[1], kind, r, show: i < show, ...(x[2] || {}) }));
export const POOL = [
  // SP
  { id: "sp10", kind: "sp", sp: 10, name: "10 SP", r: "RR", show: true },
  { id: "sp30", kind: "sp", sp: 30, name: "30 SP", r: "SR" },
  { id: "tk100", kind: "ticket", sp: 100, name: "100 SP 引換券", r: "SR" },
  { id: "tk300", kind: "ticket", sp: 300, name: "300 SP 引換券", r: "SSR" },
  { id: "tk1000", kind: "ticket", sp: 1000, name: "1000 SP 引換券", r: "SSR", secret: true },

  // ネームプレート（SSR）。名前の行の見た目が変わる → spl-plates.js
  ...[["neonr", "ネオン（赤）"], ["neonb", "ネオン（青）"], ["aurora", "オーロラ"], ["glitch", "グリッチ"], ["stained", "ステンドグラス"], ["heart", "ハート"], ["wa", "和柄（青海波）"], ["check", "チェッカーフラッグ"]]
    .map(([k, name]) => ({ id: "pl-" + k, kind: "plate", plate: k, name: "プレート「" + name + "」", r: "SSR", show: true })),

  // 二つ名・前半
  ...P("C", "pre", [["c-nemu", "ねむたげな"], ["c-nori", "ノリノリの"], ["c-hiyoko", "ひよこの"], ["c-oshaberi", "おしゃべりな"], ["c-kao", "すぐ顔に出る"], ["c-fold", "フォールドしがちな"],
    ["c-call", "コールしがちな"], ["c-yofukashi", "夜ふかしの"], ["c-girigiri", "ギリギリの"], ["c-tsuyogari", "強がりの"], ["c-kazoeru", "チップを数える"], ["c-mattari", "まったりの"],
    ["c-oseru", "推せる"], ["c-fuwafuwa", "ふわふわの"], ["c-mori", "森の"], ["c-yurufuwa", "ゆるふわ"],
    ["c-mofumofu", "もふもふの"], ["c-fushigi", "不思議の国の"], ["c-iwayuru", "いわゆる"], ["c-heart", "ハートを撃ちぬく"],
    ["c-equal", "＝"], ["c-cross", "×"], ["c-heartmark", "♡"], ["c-infinity", "∞"]], 3),
  ...P("R", "pre", [["r-bluff", "ブラフ好きの"], ["r-yomiai", "読み合いの"], ["r-tsuyoki", "強気な"], ["r-shincho", "慎重な"], ["r-kan", "勘のいい"],
    ["r-mabataki", "まばたきしない"], ["r-choppiri", "ちょっぴり強い"], ["r-orirarenai", "降りられない"], ["r-allin", "オールインしがちな"], ["r-akiramenai", "あきらめない"]], 2),
  ...P("RR", "pre", [["rr-reisei", "冷静沈着な"], ["rr-kimottama", "肝っ玉の"], ["rr-tensai", "天才肌の"], ["rr-arashi", "嵐を呼ぶ"], ["rr-muhyojo", "無表情な"]], 1),
  ...P("SR", "pre", [["sr-ichiman", "一万人に一人の"], ["sr-datenshi", "堕天使の"], ["sr-moteki", "モテ期な"], ["sr-tasogare", "黄昏の"], ["sr-shinen", "深淵の"], ["sr-erabareshi", "選ばれし"], ["sr-densetsukyu", "幻の"], ["sr-tsukiyo", "月夜の"]]),
  ...P("SSR", "pre", [["ssr-ikkaku", "一攫千金な"], ["ssr-chogekirea", "チョー激レアな"], ["ssr-nazo", "謎の"], ["ssr-shinshutsu", "神出鬼没の"], ["ssr-tenka", "唯一無二の"], ["ssr-toki", "時を止める"]]),

  // 二つ名・後半
  ...P("C", "suf", [["c-minarai", "見習い"], ["c-chipgakari", "チップ係"], ["c-cardzuki", "カード好き"], ["c-highcard", "ハイカード"], ["c-onepair", "ワンペア"],
    ["c-kansen", "観戦者"], ["c-callma", "コール魔"], ["c-foldshoku", "フォールド職人"], ["c-moriage", "盛り上げ役"], ["c-shiniri", "新入り"],
    ["c-idol", "アイドル"], ["c-akachan", "赤ちゃん"], ["c-tenshi", "天使"], ["c-soncho", "村長"], ["c-dojikko", "ドジっ子"],
    ["c-neko", "ネコ"], ["c-princess", "プリンセス"], ["c-mama", "ママ"], ["c-meganekko", "めがねっ子"],
    ["c-love", "ラブ"], ["c-love-en", "Love"], ["c-100", "100%"]], 3),
  ...P("R", "suf", [["r-twopair", "ツーペア"], ["r-three", "スリーカード"], ["r-pokerface", "ポーカーフェイス"], ["r-allinshoku", "オールイン職人"],
    ["r-nutshunter", "ナッツハンター"], ["r-stack", "スタック番長"], ["r-shobushi", "勝負師"], ["r-bluffminarai", "ブラフ見習い"]], 2),
  ...P("RR", "suf", [["rr-nuts", "ナッツ使い"], ["rr-yomishi", "読み師"], ["rr-showdown", "ショーダウンの主役"]], 1),
  ...P("SR", "suf", [["sr-daigakusei", "大学生"], ["sr-hero", "ヒーロー"], ["sr-river", "リバーの申し子"], ["sr-trump", "トランプ"], ["sr-chipmagic", "チップの魔術師"]]),
  ...P("SSR", "suf", [["ssr-luckyman", "ラッキーマン"], ["ssr-shujinko", "主人公"], ["ssr-joker", "ジョーカー"], ["ssr-ace", "エースオブスペード"], ["ssr-kesshin", "SPLの化身"]]),

];

// 高レアの「名前だけ見せる」景品（目標になるように。シークレット枠は隠したまま）
const SHOW_HIGH = ["sr-ichiman", "sr-densetsukyu", "sr-hero", "sr-daigakusei", "ssr-ikkaku", "ssr-chogekirea", "ssr-luckyman", "ssr-shujinko"];
for (const x of POOL) if (SHOW_HIGH.includes(x.id)) x.show = true;
/* =====================================================================
   期間限定ガチャ（SPを使って回す。チケットは使えません）
   ・from〜to は日本時間の日の番号（dayNumber）。to の日の 23:59 まで
   ・記録のIDは「id-回数」（例：xm-1, xm-2 …／ny-1, ny-2 …）。1回目から順番に
   ・期間が重ならないように並べる。開いているもの（なければ次に始まるもの、なければ最後のもの）が EVENT_GACHA
   ・pity 回目までに目玉が出ていなければ、その回は目玉が確定
     （xm：1人1回だけ／ny：目玉のROYALが出たら数え直し）
   ・free：最初の何回かは SP を使わない
   ===================================================================== */
export const EVENT_GACHAS = [
  {
    id: "xm", name: "クリスマスガチャ", catch: "サンタがプレゼントをオールイン！",
    cost: 50, from: 20799, to: 20812, // 2026/12/12〜12/25
    pity: 3, top: "SSR", free: 0,
    rates: { R: 60, RR: 28, SR: 9, SSR: 3 },
  },
  {
    id: "ny", name: "新春ガチャ", catch: "札姫（ふだひめ）、晴れ着で登場！",
    cost: 50, from: 20819, to: 20849, // 2027/1/1〜1/31
    pity: 10, top: "ROYAL", free: 1, repeatPity: true,
    rates: { R: 55, RR: 27, SR: 12, SSR: 4, ROYAL: 2 },
  },
];
const T = (ev, list) => list.map(([id, name, kind, r]) => ({ id, name, kind, r, show: true, ev, ...(kind === "plate" ? { plate: id.slice(5) } : {}) }));
export const EV_POOLS = {
  xm: T("xm", [
    ["xm-seiya", "聖夜の", "pre", "SSR"], ["xm-santa", "オールインサンタ", "suf", "SSR"],
    ["xm-merry", "メリーな", "pre", "SR"], ["xm-jingle", "ジングルベルな", "pre", "SR"], ["xm-awatenbo", "あわてんぼうの", "pre", "SR"], ["xm-yoteinashi", "イブも予定がない", "pre", "SR"], ["xm-christmas", "クリスマス", "suf", "SR"], ["xm-blizzard", "ブリザード", "suf", "SR"], ["xm-bocchisanta", "ぼっちサンタ", "suf", "SR"], ["xm-kuribocchi", "クリぼっち", "suf", "SR"],
    ["xm-eve", "イブの", "pre", "RR"], ["xm-yukifuru", "雪降る", "pre", "RR"], ["xm-whitexmas", "ホワイトクリスマスの", "pre", "RR"], ["xm-kiseki", "奇跡を配る", "pre", "RR"], ["xm-atsuatsu", "熱々な", "pre", "RR"], ["xm-hitorijime", "ケーキを独り占めする", "pre", "RR"], ["xm-hoshi", "ツリーの星", "suf", "RR"], ["xm-present", "プレゼント", "suf", "RR"], ["xm-jinglebet", "ジングルベット", "suf", "RR"], ["xm-bakappuru", "バカップル", "suf", "RR"], ["xm-minarai", "サンタ見習い", "suf", "RR"], ["xm-dorobo", "プレゼント泥棒", "suf", "RR"],
  ["xm-fuyuyasumi", "冬休みの", "pre", "R"], ["xm-chickenkakae", "チキンを抱えた", "pre", "R"], ["xm-nenmatsu", "年末の", "pre", "R"], ["xm-nukunuku", "ぬくぬくの", "pre", "R"], ["xm-nebo", "寝坊した", "pre", "R"], ["xm-shinjiru", "サンタを信じる", "pre", "R"], ["xm-hashagu", "雪にはしゃぐ", "pre", "R"], ["xm-akahana", "赤鼻のディーラー", "suf", "R"], ["xm-presentgakari", "プレゼント係", "suf", "R"], ["xm-cake", "ケーキ番", "suf", "R"], ["xm-chicken", "チキン好き", "suf", "R"], ["xm-kutsushita", "靴下", "suf", "R"], ["xm-kotatsumuri", "こたつむり", "suf", "R"], ["xm-futtcho", "太っちょ", "suf", "R"],
    ["xm-plsnow", "プレート「スノー」", "plate", "SSR"], ["xm-plillum", "プレート「イルミネーション」", "plate", "SSR"],
  ]),
  ny: T("ny", [
    // ROYAL（目玉）：札姫（ふだひめ）の4人。ネームプレートになる
    ["ny-plshizuku", "スペード 刀祢シズク（正月）", "plate", "ROYAL"], ["ny-plakane", "ハート 心野アカネ（正月）", "plate", "ROYAL"],
    ["ny-plmirei", "ダイヤ 綺羅ミレイ（正月）", "plate", "ROYAL"], ["ny-plnono", "クラブ 葉山ノノ（正月）", "plate", "ROYAL"],
    // 二つ名（「新春ガチャ 二つ名の候補」で採用したもの）
    ["ny-daikichi", "大大吉な", "pre", "SSR"], ["ny-takarabune", "宝船に乗った", "pre", "SSR"], ["ny-shuyaku", "正月の主役", "suf", "SSR"],
    ["ny-sanganichi", "三が日無敗の", "pre", "SR"], ["ny-allin", "正月早々オールインの", "pre", "SR"], ["ny-toshikoshi", "年越しコールの", "pre", "SR"],
    ["ny-spade", "スペードを従える", "pre", "SR"], ["ny-heart", "ハートを射止めた", "pre", "SR"], ["ny-diamond", "ダイヤに輝く", "pre", "SR"], ["ny-club", "クラブに恵まれた", "pre", "SR"],
    ["ny-hatsuyume", "初夢に出てくる", "pre", "SR"], ["ny-fukuyobu", "福を呼ぶ", "pre", "SR"], ["ny-kakizome", "書き初めの", "pre", "SR"],
    ["ny-fukunokami", "福の神ディーラー", "suf", "SR"], ["ny-pokerface", "正月ポーカーフェイス", "suf", "SR"], ["ny-kadomatsu", "門松", "suf", "SR"], ["ny-shishimai", "獅子舞", "suf", "SR"], ["ny-hatsuhinode", "初日の出", "suf", "SR"],
    ["ny-bluff", "初ブラフの", "pre", "RR"], ["ny-kagamiraise", "鏡もちをレイズする", "pre", "RR"], ["ny-hatsumode", "初詣の", "pre", "RR"], ["ny-haregi", "晴れ着の", "pre", "RR"], ["ny-mochitsuki", "餅つきの", "pre", "RR"],
    ["ny-kagamimochi", "鏡もち", "suf", "RR"], ["ny-manekineko", "招き猫", "suf", "RR"], ["ny-fukubukuro", "福袋", "suf", "RR"], ["ny-shochikubai", "松竹梅", "suf", "RR"], ["ny-daruma", "だるま", "suf", "RR"], ["ny-karuta", "かるた名人", "suf", "RR"],
    ["ny-fold", "初フォールドの", "pre", "R"], ["ny-osechi", "おせちをチェックする", "pre", "R"], ["ny-kyou", "凶を引いた", "pre", "R"], ["ny-shiromiso", "雑煮は白味噌派の", "pre", "R"], ["ny-sumashi", "雑煮はすまし派の", "pre", "R"],
    ["ny-kotatsu", "こたつの", "pre", "R"], ["ny-neshogatsu", "寝正月の", "pre", "R"], ["ny-zouni", "お雑煮おかわりの", "pre", "R"], ["ny-shogatsuboke", "正月ボケの", "pre", "R"],
    ["ny-hagoita", "羽子板", "suf", "R"], ["ny-takoage", "凧あげ名人", "suf", "R"], ["ny-mikan", "みかん", "suf", "R"], ["ny-omikuji", "おみくじ", "suf", "R"], ["ny-fukuwarai", "福笑い", "suf", "R"],
  ]),
};
export const EV_POOL_ALL = Object.values(EV_POOLS).flat();
// 札姫（ふだひめ）の名前の読み（漢字が読みにくいので、結果の画面や中身の一覧で添える）
export const KANA = { shizuku: "とね しずく", akane: "ここの あかね", mirei: "きら みれい", nono: "はやま のの" };
export const isDemoCfg = !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey === "YOUR_API_KEY";
// デモだけ：?ev=ny（または localStorage の spl-demo-ev）で、その期間限定ガチャを開いているものとして試せる
const demoEv = (() => {
  if (!isDemoCfg || typeof location === "undefined") return "";
  try { const q = new URLSearchParams(location.search).get("ev"); if (q) localStorage.setItem("spl-demo-ev", q); return localStorage.getItem("spl-demo-ev") || ""; } catch { return ""; }
})();
function pickEvent(day) {
  const forced = EVENT_GACHAS.find(e => e.id === demoEv); if (forced) return forced;
  return EVENT_GACHAS.find(e => day >= e.from && day <= e.to) || EVENT_GACHAS.find(e => day < e.from) || EVENT_GACHAS[EVENT_GACHAS.length - 1];
}
export const EVENT_GACHA = pickEvent(dayNumber());
export const EV_POOL = EV_POOLS[EVENT_GACHA.id];
export const evById = id => EVENT_GACHAS.find(e => e.id === id);
export const demoForced = id => !!demoEv && demoEv === id;
export const evOpen = (day = dayNumber()) => (demoEv && EVENT_GACHA.id === demoEv) || (day >= EVENT_GACHA.from && day <= EVENT_GACHA.to);
export const evDaysLeft = (day = dayNumber()) => (demoEv && EVENT_GACHA.id === demoEv) ? Math.max(1, EVENT_GACHA.to - EVENT_GACHA.from + 1) : EVENT_GACHA.to - day + 1;
export const evStartsIn = (day = dayNumber()) => EVENT_GACHA.from - day;
export const evCostOf = n => (n <= (EVENT_GACHA.free || 0) ? 0 : EVENT_GACHA.cost);
/* 目玉が出るまでの残り回数（past は前の回までの item の配列）。repeatPity なら最後に目玉が出た回から数え直す */
export function pityLeft(past, E = EVENT_GACHA) {
  const P = EV_POOLS[E.id], top = id => (P.find(p => p.id === id) || {}).r === E.top;
  if (!E.repeatPity) return past.some(top) ? null : Math.max(0, E.pity - past.length);
  let since = 0; for (const id of past) since = top(id) ? 0 : since + 1;
  return Math.max(0, E.pity - since);
}
/* 何回目を回すか（n）と、もう持っている景品で結果を決める。前の回までの記録 past（item の配列）で目玉の確定を判断 */
export function drawEvent(uid, n, owned = new Set(), past = [], E = EVENT_GACHA) {
  const P = EV_POOLS[E.id], rnd = seeded(uid + ":" + E.id + "-" + n);
  const tiers = RARITY.filter(t => E.rates[t.id]).map(t => ({ ...t, rate: E.rates[t.id] }));
  const sum = tiers.reduce((a, t) => a + t.rate, 0);
  let x = rnd() * sum, r = tiers[0];
  for (const t of tiers) { if (x < t.rate) { r = t; break; } x -= t.rate; }
  const left = pityLeft(past, E);
  const pity = left === 1 && r.id !== E.top;
  if (left === 1) r = tiers.find(t => t.id === E.top);
  let pool = P.filter(p => p.r === r.id);
  if (r.id === E.top && pool.some(p => !owned.has(p.id))) pool = pool.filter(p => !owned.has(p.id)); // 目玉は持っていないものから
  const item = pool[Math.floor(rnd() * pool.length) % pool.length];
  return { item, rarity: r, dup: owned.has(item.id), sp: 0, ticket: 0, pity };
}
export const itemOf = id => POOL.find(x => x.id === id) || EV_POOL_ALL.find(x => x.id === id);
export const rarityOf = id => RARITY.find(x => x.id === id);

/* 日本時間の「日」の番号（0時で切り替わる） */
export function dayNumber(ms = Date.now()) { return Math.floor((ms + 9 * 3600e3) / 864e5); }
export function msUntilNext(ms = Date.now()) { return (dayNumber(ms) + 1) * 864e5 - 9 * 3600e3 - ms; }

/* 会員ID＋日付から決まる乱数（同じ日は何度計算しても同じ結果） */
export function seeded(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  let t = (h1 ^ h2) >>> 0; // mulberry32
  return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}

/* 結果を決める。key = その日の番号（デイリー）か、チケットのID（"t-日" / "r-日"）
   owned = もう持っている景品id の Set（かぶり判定だけに使う）
   "r-" のチケットは RR 以上確定（RR・SR・SSR の確率の比はそのまま） */
// 確率を変える前（〜2026/12）の値。前に当たった引換券を運営ページで確認するときに使う
export const OLD_RATES = { C: 50, R: 30, RR: 14, SR: 5.5, SSR: 0.5 };
export function drawFor(uid, key, owned = new Set(), rates = null) {
  const rnd = seeded(uid + ":" + key);
  const RT = rates ? RARITY.map(t => ({ ...t, rate: rates[t.id] ?? t.rate })) : RARITY;
  const k = String(key);
  // r-／pr…／lvr-／scr…：RR以上確定、lvs-／scs…：SR以上確定（スクラッチのチケットは sc◯n-週）
  const tiers = /^(lvs-|scs)/.test(k) ? RT.filter(t => ["SR", "SSR"].includes(t.id)) : /^(r-|pr|lvr-|scr)/.test(k) ? RT.filter(t => ["RR", "SR", "SSR"].includes(t.id)) : RT.filter(t => t.rate > 0);
  const sum = tiers.reduce((a, t) => a + t.rate, 0);
  let x = rnd() * sum, r = tiers[0];
  for (const t of tiers) { if (x < t.rate) { r = t; break; } x -= t.rate; }
  let pool = POOL.filter(p => p.r === r.id && !p.secret);
  const secretRoll = rnd() * 100;
  if (r.id === "SSR" && secretRoll < SECRET_RATE) pool = POOL.filter(p => p.secret);
  const item = pool[Math.floor(rnd() * pool.length) % pool.length];
  const collectible = item.kind === "pre" || item.kind === "suf";
  const dup = collectible && owned.has(item.id);
  return { item, rarity: r, dup, sp: item.kind === "sp" ? item.sp : 0, ticket: item.kind === "ticket" ? item.sp : 0 };
}
