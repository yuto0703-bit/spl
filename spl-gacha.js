/* =====================================================================
   SPL デイリーガチャ（1日1回・無料）
   ・日本時間の0時に回せるようになります
   ・結果は「会員ID＋日付」で決まるので、ページを開き直しても変わりません
     （運営ページで引換券が本物か確かめるのにも使います）
   ・ガチャはお金では回せません。SPもお金や景品には換えられません
   ===================================================================== */

// レア度と出る確率（合計100）
export const RARITY = [
  { id: "C", name: "コモン", rate: 65, color: "#fff8f2" },
  { id: "R", name: "レア", rate: 22, color: "#7ab8ff" },
  { id: "RR", name: "ダブルレア", rate: 9, color: "#57e39c" },
  { id: "SR", name: "スーパーレア", rate: 3.5, color: "#c78bff" },
  { id: "SSR", name: "スーパースペシャルレア", rate: 0.5, color: "#ffe14a" },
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
export const itemOf = id => POOL.find(x => x.id === id);
export const rarityOf = id => RARITY.find(x => x.id === id);

/* 日本時間の「日」の番号（0時で切り替わる） */
export const dayNumber = (ms = Date.now()) => Math.floor((ms + 9 * 3600e3) / 864e5);
export function msUntilNext(ms = Date.now()) { return (dayNumber(ms) + 1) * 864e5 - 9 * 3600e3 - ms; }

/* 会員ID＋日付から決まる乱数（同じ日は何度計算しても同じ結果） */
function seeded(str) {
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
  // r-／pr…／lvr-：RR以上確定、lvs-：SR以上確定
  const tiers = /^lvs-/.test(k) ? RT.filter(t => ["SR", "SSR"].includes(t.id)) : /^(r-|pr|lvr-)/.test(k) ? RT.filter(t => ["RR", "SR", "SSR"].includes(t.id)) : RT;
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
