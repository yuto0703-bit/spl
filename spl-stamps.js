/* =====================================================================
   SPL スタンプカード
   ・3週間で1枚、20マス。1日1回ボタンで押す（休んでも続きから進む）
   ・毎マスに何かのごほうび（毎日なにかもらえる）。1枚で合計130 SP（期間限定ガチャ2〜3回分）
   ・10マス目と20マス目で、期間限定の二つ名を「前半＋後半」の組でもらえる
     期間限定の二つ名は、そのカードの期間を逃すと二度と取れません
   ===================================================================== */
import { dayNumber } from "./spl-gacha.js";

export const SQUARES = 20;
export const DAYS_PER_CARD = 21;
// 第1期のはじまり（日本時間の日の番号）。2026年12月4日(金)
export const ANCHOR_DAY = dayNumber(Date.UTC(2026, 11, 3, 15, 0)); // = 2026/12/04 0:00 JST

/* 毎マスのごほうび（マス番号: 内容）
   → 毎日なにかもらえるように、全部のマスに中身を入れています */
export const MILESTONES = {
  1: { sp: 5 },
  2: { shards: 1 },            // かけら +1
  3: { sp: 10 },
  4: { sp: 5 },
  5: { ticket: "t" },          // ガチャチケット
  6: { shards: 1 },
  7: { sp: 10 },
  8: { sp: 5 },
  9: { shards: 1 },
  10: { sp: 20, limited: true },  // +20 SP ＋ 期間限定の二つ名（前半＋後半の組）。組がないカードは さらに +10 SP
  11: { sp: 5 },
  12: { sp: 10 },
  13: { shards: 1 },
  14: { ticket: "t" },
  15: { shards: 5 },
  16: { sp: 20 },
  17: { sp: 10 },
  18: { ticket: "t" },
  19: { shards: 1 },
  20: { sp: 30, ticket: "r", limited: true }, // +30 SP ＋ RR以上確定チケット ＋ 期間限定の二つ名
};
// 1枚ぜんぶ押すと 合計130 SP（期間限定ガチャ 50SP なら2〜3回分）・かけら10個・ガチャチケット3枚・RR以上確定1枚

/* 期間限定の二つ名カレンダー（2026〜2027年）。
   10マス目と20マス目で、それぞれ「前半＋後半」の組（セット）がもらえます。
   書き方： s10: [前半, 後半], s20: [前半, 後半]  （どれも ["id", "名前"]）
   組がないカードは、10マス目が +10 SP、20マス目が かけら+3 になります。
   名前を足すときは、id（英小文字・数字・ハイフン）を他と重ならないようにしてください。 */
export const CARDS = [
  { no: 1, theme: "師走", color: "winter", s10: [["l-shiwasu", "師走の"], ["l-santa", "サンタ"]], s20: [["l-yukidaruma-no", "雪だるまの"], ["l-tonakai", "トナカイ"]] },
  { no: 2, theme: "年越し", color: "winter", s10: [["l-toshikoshi", "年越しの"], ["l-yukidaruma", "雪だるま"]], s20: [["l-hatsuyume", "初夢の"], ["l-shishimai", "舞い獅子"]] },
  { no: 3, theme: "節分", color: "winter", s10: [["l-onihasoto", "鬼は外の"], ["l-oni", "鬼"]], s20: [["l-kotatsu", "こたつの"], ["l-fukunokami", "福の神"]] },
  { no: 4, theme: "バレンタイン", color: "pink", s10: [["l-choco", "チョコっと甘い"], ["l-valentine", "バレンタイン"]], s20: [["l-honmei", "本命の"], ["l-cupid", "キューピッド"]] },
  { no: 5, theme: "卒業", color: "spring", s10: [["l-sotsugyo", "卒業の"], ["l-sotsugyosei", "卒業生"]], s20: [["l-tabidachi", "旅立ちの"], ["l-senpai", "先輩"]] },
  { no: 6, theme: "新歓", color: "spring", s10: [["l-shinkan", "新歓の"], ["l-shinnyusei", "新入生"]], s20: [["l-sakura", "さくらの"], ["l-shinsei", "新星"]] },
  { no: 7, theme: "春", color: "spring", s10: [["l-pokapoka", "ぽかぽかの"], ["l-ohanami", "お花見隊長"]], s20: [["l-harukaze", "春風の"], ["l-tsubame", "つばめ"]] },
  { no: 8, theme: "初夏", color: "green", s10: [["l-wakaba", "若葉の"], ["l-koinobori", "こいのぼり"]], s20: [["l-sawayaka", "さわやかな"], ["l-shinryoku", "新緑"]] },
  { no: 9, theme: "梅雨", color: "rain", s10: [["l-ameagari", "雨上がりの"], ["l-teruteru", "てるてる坊主"]], s20: [["l-ajisai", "あじさいの"], ["l-katatsumuri", "かたつむり"]] },
  { no: 10, theme: "初夏", color: "green", s10: [["l-hotaru", "ほたるの"], ["l-ramune", "ラムネ"]], s20: [["l-yudachi", "夕立の"], ["l-kaeru", "カエル"]] },
  { no: 11, theme: "七夕", color: "night", s10: [["l-tanabata", "七夕の"], ["l-orihime", "織姫"]], s20: [["l-amanogawa", "天の川の"], ["l-hikoboshi", "彦星"]] },
  { no: 12, theme: "花火", color: "summer", s10: [["l-hanabi", "花火の"], ["l-hanabishi", "花火師"]], s20: [["l-natsumatsuri", "夏祭りの"], ["l-kingyo", "金魚すくい名人"]] },
  { no: 13, theme: "真夏", color: "summer", s10: [["l-manatsu", "真夏の"], ["l-kakigori", "かき氷"]], s20: [["l-hiyake", "日焼けした"], ["l-natsuyasumi", "夏休み"]] },
  { no: 14, theme: "お月見", color: "night", s10: [["l-tsukimi", "月見の"], ["l-usagi", "うさぎ"]], s20: [["l-mangetsu", "満月の"], ["l-odango", "お団子"]] },
  { no: 15, theme: "秋", color: "autumn", s10: [["l-shokuyoku", "食欲の"], ["l-satsumaimo", "さつまいも"]], s20: [["l-akikaze", "秋風の"], ["l-donguri", "どんぐり"]] },
  { no: 16, theme: "ハロウィン＆ポプラ祭", color: "autumn", s10: [["l-halloween", "ハロウィンの"], ["l-kabocha", "かぼちゃ"]], s20: [["l-poplar", "ポプラ祭の"], ["l-jikkoiin", "実行委員"]] },
  { no: 17, theme: "紅葉", color: "autumn", s10: [["l-koyo", "紅葉の"], ["l-momiji", "もみじ"]], s20: [["l-kogarashi", "木枯らしの"], ["l-yakiimo", "焼きいも"]] },
].map(c => {
  const set = (arr, at) => (arr || []).map(([id, name], i) => ({ id, name, at, part: i === 0 ? "pre" : "suf" }));
  const all = [...set(c.s10, 10), ...set(c.s20, 20)];
  return { ...c, all, pre: all.filter(x => x.part === "pre"), suf: all.filter(x => x.part === "suf") };
});

/* その日が何枚目のカードか（1〜）。カレンダーの外は空のカード */
export function cardNoOf(day = dayNumber()) { return Math.floor((day - ANCHOR_DAY) / DAYS_PER_CARD) + 1; }
export function cardOf(no) {
  const c = CARDS.find(x => x.no === no) || { no, theme: "", color: "winter", all: [], pre: [], suf: [] };
  const start = ANCHOR_DAY + (no - 1) * DAYS_PER_CARD, end = start + DAYS_PER_CARD - 1;
  return { ...c, start, end };
}
export const dayToDate = day => new Date(day * 864e5); // getUTC〜 で日本時間の日付
export function cardLabel(c) {
  const a = dayToDate(c.start), b = dayToDate(c.end);
  return `${a.getUTCMonth() + 1}/${a.getUTCDate()}〜${b.getUTCMonth() + 1}/${b.getUTCDate()}`;
}

/* n マス目を押したときにもらえるもの */
export function rewardFor(n, card) {
  const m = MILESTONES[n] || {};
  let sp = m.sp || 0, shards = m.shards || 0, items = [];
  if (m.limited) {
    items = (card.all || []).filter(x => x.at === n).map(x => x.id);
    if (!items.length) { if (n === 10) sp += 10; else shards += 3; }
  }
  return { n, sp, shards, ticket: m.ticket || "", items };
}

/* 期間限定の二つ名すべて（図鑑用） */
export const LIMITED = CARDS.flatMap(c => c.all.map(x => ({ ...x, card: c.no })));
