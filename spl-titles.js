/* =====================================================================
   SPL 称号（二つ名・やり込み・隠し）
   ここで名前と条件を決めています。条件は「f（その人の記録）」から計算します。
   f の中身は factsOf() を見てください。
   ===================================================================== */
import { statsOf, tierOf, STEPS, levelOf, rpBestOf, RANKED } from "./spl-core.js";
import { POOL, RARITY, EV_POOLS, EVENT_GACHAS } from "./spl-gacha.js";
import { LIMITED, cardOf } from "./spl-stamps.js";

const n = (cur, max) => ({ cur: Math.min(cur, max), max });
const rname = r => r;
const rpN = (f, x) => n(f.rpBest, x); // 「1,125 / 1,300」のように最高RPで表示
/* ガチャで出る二つ名 */
function gachaNames(kind) {
  return POOL.filter(x => x.kind === kind).map(x => ({ id: x.id, name: x.name, cond: `デイリーガチャで出る（${rname(x.r)}）`, p: f => n(f.items.has(x.id) ? 1 : 0, 1), gacha: x.r, show: x.show }));
}
/* 期間限定ガチャの二つ名（期間が終わると、もう手に入らない） */
function evNames(kind) {
  const md = day => { const d = new Date(day * 864e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
  return EVENT_GACHAS.flatMap(E => EV_POOLS[E.id].filter(x => x.kind === kind).map(x => ({ id: x.id, name: x.name, cond: `${E.name}（${md(E.from)}〜${md(E.to)}）で出る（${x.r}）`, p: f => n(f.items.has(x.id) ? 1 : 0, 1), gacha: x.r, show: true, limited: true })));
}
/* スタンプカードの期間限定の二つ名 */
function limitedNames(part) {
  return LIMITED.filter(x => x.part === part).map(x => {
    const c = cardOf(x.card);
    return { id: x.id, name: x.name, cond: `スタンプカード第${x.card}期（${c.theme}）の${x.at}マス目`, p: f => n(f.items.has(x.id) ? 1 : 0, 1), season: x.card, seasonStart: c.start, seasonEnd: c.end };
  });
}

/* 運営特別賞（大会のあとに運営が選んで贈る。ガチャでは出ない） */
export const AWARDS = [
  ["aw-mvp", "MVP", "その大会でいちばん光った人"],
  ["aw-bluff", "ベストブラフ賞", "いちばんきれいなブラフ"],
  ["aw-fold", "ナイスフォールド賞", "いちばんえらいフォールド"],
  ["aw-mood", "ムードメーカー賞", "テーブルを明るくした人"],
  ["aw-manner", "ベストマナー賞", "マナーが光った人"],
  ["aw-rookie", "ルーキー賞", "初参加で光った人"],
  ["aw-kanto", "敢闘賞", "最後まで粘った人"],
  ["aw-gyakuten", "大逆転賞", "ショートスタックから大逆転"],
  ["aw-heart", "鉄の心臓賞", "大勝負に踏み込んだ人"],
  ["aw-river", "リバーの奇跡賞", "リバーで奇跡を起こした人"],
  ["aw-dendo", "殿堂入り", "SPLに長く大きく貢献した人"],
  ["aw-taisho", "SPL大賞", "その年いちばんの活躍をした人（年間表彰）"],
].map(([id, name, cond]) => ({ id, name, cond }));

/* 二つ名・前半（〜の） */
export const PRE = [
  { id: "hajimete", name: "はじめての", cond: "初めて大会・練習会に参加", p: f => n(f.plays, 1) },
  { id: "joren", name: "常連の", cond: "大会・練習会あわせて参加10回", p: f => n(f.plays, 10) },
  { id: "kokabu", name: "古株の", cond: "大会・練習会あわせて参加30回", p: f => n(f.plays, 30) },
  { id: "fujimi", name: "不死身の", cond: "大会・練習会あわせて参加20回", p: f => n(f.plays, 20) },
  { id: "densetsu", name: "伝説の", cond: "大会・練習会あわせて参加50回", p: f => n(f.plays, 50) },
  { id: "kaikin", name: "皆勤の", cond: "大会・練習会に5回連続で参加", p: f => n(f.streak, 5) },
  { id: "kosan", name: "古参の", cond: "登録から1年", p: f => n(f.days, 365) },
  { id: "soseiki", name: "創設期の", cond: "最初の4大会（第0回〜第3回）のどれかに参加（練習会はのぞく）", p: f => n(f.founding ? 1 : 0, 1), limited: true },
  { id: "shori", name: "勝利の", cond: "優勝1回", p: f => n(f.win1, 1) },
  { id: "nikan", name: "二冠の", cond: "優勝2回", p: f => n(f.win1, 2) },
  { id: "sankan", name: "三冠王の", cond: "優勝3回", p: f => n(f.win1, 3) },
  { id: "ouja", name: "王者の", cond: "優勝5回", p: f => n(f.win1, 5) },
  { id: "hyoshodai", name: "表彰台の", cond: "入賞（3位以内）5回", p: f => n(f.podium, 5) },
  { id: "sekihai", name: "惜敗の", cond: "2位を3回", p: f => n(f.win2, 3) },
  { id: "doumedal", name: "銅メダルの", cond: "3位を3回", p: f => n(f.win3, 3) },
  { id: "antei", name: "安定の", cond: "3大会連続で入賞（練習会はのぞく）", p: f => n(f.podStreak, 3) },
  { id: "renpa", name: "連覇の", cond: "2大会連続で優勝（練習会はのぞく）", p: f => n(f.repeat ? 1 : 0, 1) },
  { id: "mukan", name: "無冠の", cond: "大会・練習会あわせて参加10回で、大会の優勝なし（優勝すると消えます・コンプの数には入りません）", p: f => n(f.win1 ? 0 : f.plays, 10), extra: true },
  { id: "obutai", name: "大舞台の", cond: "20人以上の大会で入賞（練習会はのぞく）", p: f => n(f.bigStage, 1) },
  { id: "kotsukotsu", name: "コツコツの", cond: "累計 2,000 SP", p: f => n(f.earned, 2000) },
  { id: "fugo", name: "富豪の", cond: "累計 5,000 SP", p: f => n(f.earned, 5000) },
  { id: "daifugo", name: "大富豪の", cond: "累計 15,000 SP", p: f => n(f.earned, 15000) },
  { id: "kimae", name: "気前のいい", cond: "チップ交換10回", p: f => n(f.exchange, 10) },
  { id: "sewayaki", name: "世話焼きの", cond: "運営のお手伝い3回", p: f => n(f.help, 3) },
  { id: "ennoshita", name: "縁の下の", cond: "運営のお手伝い10回", p: f => n(f.help, 10) },
  { id: "haru", name: "春の", cond: "4〜6月に大会か練習会に参加", p: f => n(f.season.has("spring") ? 1 : 0, 1) },
  { id: "natsu", name: "夏の", cond: "7〜9月に大会か練習会に参加", p: f => n(f.season.has("summer") ? 1 : 0, 1) },
  { id: "aki", name: "秋の", cond: "10〜12月に大会か練習会に参加", p: f => n(f.season.has("autumn") ? 1 : 0, 1) },
  { id: "fuyu", name: "冬の", cond: "1〜3月に大会か練習会に参加", p: f => n(f.season.has("winter") ? 1 : 0, 1) },
  // ランクの二つ名（ランクマッチのRP。いちど届けば、そのあと下がっても消えません）
  { id: "hakugin", name: "白銀の", cond: "ランクマッチでSILVERに到達（1,300 RP）", p: f => rpN(f, 1300), ranked: true },
  { id: "ougon", name: "黄金の", cond: "ランクマッチでGOLDに到達（2,300 RP）", p: f => rpN(f, 2300), ranked: true },
  { id: "hakkin", name: "白金の", cond: "ランクマッチでPLATINUMに到達（3,300 RP）", p: f => rpN(f, 3300), ranked: true },
  { id: "shikkoku", name: "漆黒の", cond: "ランクマッチでBLACKに到達（4,600 RP）", p: f => rpN(f, 4600), ranked: true },
  { id: "shinku", name: "真紅の", cond: "？？？", p: f => rpN(f, 7000), hidden: true, ranked: true },
  // ランクマッチの二つ名
  { id: "shokaku", name: "昇格の", cond: "ランクマッチで初めて★かランクが上がる", p: f => n(f.bestIdx, 1), ranked: true },
  { id: "kenjitsu", name: "堅実な", cond: "ランクマッチで5試合続けてRPが減らない", p: f => n(f.rp.bestStreak, 5), ranked: true },
  { id: "teppeki", name: "鉄壁の", cond: "ランクマッチで10試合続けてRPが減らない", p: f => n(f.rp.bestStreak, 10), ranked: true },
  { id: "ichigeki", name: "一撃の", cond: "ランクマッチ1試合で +300 RP（上限いっぱい）", p: f => n(Math.max(0, f.rp.maxGain), 300), ranked: true },
  { id: "muhai", name: "無敗の", cond: "ランクマッチ5試合以上で、RPが一度も減っていない（減ると消えます・コンプの数には入りません）", p: f => n(f.rp.minus ? 0 : f.rp.games, 5), extra: true, ranked: true },
  // レベルの二つ名（続けた証）
  { id: "lv-kakedashi", name: "駆け出しの", cond: "Lv.5になる", p: f => n(f.level, 5), lvT: true },
  { id: "lv-ichininmae", name: "一人前の", cond: "Lv.10になる", p: f => n(f.level, 10), lvT: true },
  { id: "lv-banare", name: "場慣れした", cond: "Lv.15になる", p: f => n(f.level, 15), lvT: true },
  { id: "lv-jukuren", name: "熟練の", cond: "Lv.20になる", p: f => n(f.level, 20), lvT: true },
  { id: "lv-nenki", name: "年季の入った", cond: "Lv.25になる", p: f => n(f.level, 25), lvT: true },
  { id: "lv-tatsujin", name: "達人の", cond: "Lv.30になる", p: f => n(f.level, 30), lvT: true },
  { id: "lv-hyakusen", name: "百戦錬磨の", cond: "Lv.40になる", p: f => n(f.level, 40), lvT: true },
  { id: "lv-sennin", name: "仙人の", cond: "Lv.50になる", p: f => n(f.level, 50), lvT: true },
  { id: "lv-densho", name: "伝承の", cond: "Lv.70になる", p: f => n(f.level, 70), lvT: true },
  { id: "lv-kaseki", name: "生きた化石の", cond: "Lv.80になる", p: f => n(f.level, 80), lvT: true },
  { id: "lv-kiwameshi", name: "極めし", cond: "Lv.99になる", p: f => n(f.level, 99), lvT: true },
  { id: "lv-hoshi", name: "星を持つ", cond: "★1になる（Lv.99のあと、もう一周）", p: f => n(f.star, 1), lvT: true },
  { id: "lv-itsutsuboshi", name: "五つ星の", cond: "★5になる", p: f => n(f.star, 5), lvT: true },
  { id: "lv-ginga", name: "銀河の", cond: "★10になる", p: f => n(f.star, 10), lvT: true },
  { id: "lv-eien", name: "永遠の", cond: "★20になる", p: f => n(f.star, 20), lvT: true },
  // 練習会の称号（練習会の参加・順位だけで数える）
  { id: "renshu-nesshin", name: "練習熱心な", cond: "練習会に3回参加", p: f => n(f.pPlays, 3), practice: true },
  { id: "doryokuka", name: "努力家の", cond: "練習会に10回参加", p: f => n(f.pPlays, 10), practice: true },
  { id: "tanren", name: "鍛錬の", cond: "練習会に20回参加", p: f => n(f.pPlays, 20), practice: true },
  { id: "dojo-yaburi", name: "道場破りの", cond: "練習会で優勝3回", p: f => n(f.pWin, 3), practice: true },
  { id: "renshu-saikyo", name: "練習では最強の", cond: "練習会の優勝回数が、大会の優勝回数より3回以上多い", p: f => n(Math.max(0, f.pWin - f.win1), 3), practice: true },
  // 猛者の中の猛者だけ
  { id: "haou", name: "覇王の", cond: "優勝10回", p: f => n(f.win1, 10), mosa: true },
  { id: "ikeru", name: "生ける伝説の", cond: "大会・練習会あわせて参加100回", p: f => n(f.plays, 100), mosa: true },
  { id: "muso", name: "無双の", cond: "3大会連続で優勝（練習会はのぞく）", p: f => n(f.winStreak, 3), mosa: true },
  { id: "fudo", name: "不動の", cond: "大会・練習会に24回連続で参加（1年休まず）", p: f => n(f.streak, 24), mosa: true },
  { id: "shinwa", name: "神話の", cond: "累計 100,000 SP（レジェンド枠）", p: f => n(f.earned, 100000), mosa: true },
  ...gachaNames("pre"),
  ...limitedNames("pre"),
  ...evNames("pre"),
];

/* 二つ名・後半（名詞） */
export const SUF = [
  { id: "rookie", name: "ルーキー", cond: "登録する（最初から持っている）", p: () => n(1, 1) },
  { id: "small-blind", name: "スモールブラインド", cond: "大会・練習会あわせて参加3回", p: f => n(f.plays, 3) },
  { id: "regular", name: "レギュラー", cond: "大会・練習会あわせて参加5回", p: f => n(f.plays, 5) },
  { id: "big-blind", name: "ビッグブラインド", cond: "大会・練習会あわせて参加10回", p: f => n(f.plays, 10) },
  { id: "veteran", name: "ベテラン", cond: "大会・練習会あわせて参加20回", p: f => n(f.plays, 20) },
  { id: "finalist", name: "ファイナリスト", cond: "入賞1回", p: f => n(f.podium, 1) },
  { id: "yominooni", name: "読みの鬼", cond: "入賞15回", p: f => n(f.podium, 15) },
  { id: "champion", name: "チャンピオン", cond: "優勝1回", p: f => n(f.win1, 1) },
  { id: "ace", name: "エース", cond: "優勝3回", p: f => n(f.win1, 3) },
  { id: "king", name: "キング", cond: "優勝5回", p: f => n(f.win1, 5) },
  { id: "queen", name: "クイーン", cond: "2位を5回", p: f => n(f.win2, 5) },
  { id: "jack", name: "ジャック", cond: "3位を5回", p: f => n(f.win3, 5) },
  { id: "dealer", name: "ディーラー", cond: "運営のお手伝い1回", p: f => n(f.help, 1) },
  { id: "supporter", name: "サポーター", cond: "運営のお手伝い3回", p: f => n(f.help, 3) },
  { id: "floorman", name: "フロアマン", cond: "運営のお手伝い5回", p: f => n(f.help, 5) },
  { id: "straight", name: "ストレート", cond: "大会・練習会に5回連続で参加", p: f => n(f.streak, 5) },
  { id: "full-house", name: "フルハウス", cond: "優勝・2位・3位を全部経験", p: f => n((f.win1 ? 1 : 0) + (f.win2 ? 1 : 0) + (f.win3 ? 1 : 0), 3) },
  { id: "four-card", name: "フォーカード", cond: "春夏秋冬すべての季節に大会か練習会に参加", p: f => n(f.season.size, 4) },
  { id: "straight-flush", name: "ストレートフラッシュ", cond: "5大会連続で入賞（練習会はのぞく）", p: f => n(f.podStreak, 5) },
  { id: "royal-flush", name: "ロイヤルフラッシュ", cond: "ランクマッチでBLACK★3に到達（4,000 RP）", p: f => rpN(f, 4000), ranked: true },
  // ランクマッチの二つ名
  { id: "chip-leader", name: "チップリーダー", cond: "ランクマッチでチップ1位を5回", p: f => n(f.rp.top, 5), ranked: true },
  { id: "darkhorse", name: "ダークホース", cond: "BRONZEかSILVERのときに、ランクマッチでチップ1位", p: f => n(f.rp.dark, 1), ranked: true },
  { id: "high-roller", name: "ハイローラー", cond: "ランクマッチでBLACKに到達", p: f => rpN(f, 4600), ranked: true },
  { id: "founder", name: "創設メンバー", cond: "第0回大会に参加（もう取れない限定）", p: f => n(f.founder ? 1 : 0, 1), limited: true },
  // レベルの二つ名
  { id: "lv-minarai", name: "見習い", cond: "Lv.5になる", p: f => n(f.level, 5), lvT: true },
  { id: "lv-player", name: "プレイヤー", cond: "Lv.10になる", p: f => n(f.level, 10), lvT: true },
  { id: "lv-jorenkyaku", name: "常連客", cond: "Lv.15になる", p: f => n(f.level, 15), lvT: true },
  { id: "lv-furutsuwamono", name: "古強者", cond: "Lv.20になる", p: f => n(f.level, 20), lvT: true },
  { id: "lv-junin", name: "住人", cond: "Lv.25になる", p: f => n(f.level, 25), lvT: true },
  { id: "lv-master", name: "マスター", cond: "Lv.30になる", p: f => n(f.level, 30), lvT: true },
  { id: "lv-shisho", name: "師匠", cond: "Lv.40になる", p: f => n(f.level, 40), lvT: true },
  { id: "lv-chorou", name: "長老", cond: "Lv.50になる", p: f => n(f.level, 50), lvT: true },
  { id: "lv-nushi", name: "主（ぬし）", cond: "Lv.60になる", p: f => n(f.level, 60), lvT: true },
  { id: "lv-kataribe", name: "語り部", cond: "Lv.70になる", p: f => n(f.level, 70), lvT: true },
  { id: "lv-mamorigami", name: "守り神", cond: "Lv.90になる", p: f => n(f.level, 90), lvT: true },
  { id: "lv-ikijibiki", name: "生き字引", cond: "Lv.99になる", p: f => n(f.level, 99), lvT: true },
  { id: "lv-chouetsu", name: "超越者", cond: "★1になる（Lv.99のあと、もう一周）", p: f => n(f.star, 1), lvT: true },
  { id: "lv-hoshinoou", name: "星の王", cond: "★5になる", p: f => n(f.star, 5), lvT: true },
  { id: "lv-uchujin", name: "宇宙人", cond: "★10になる", p: f => n(f.star, 10), lvT: true },
  // 練習会の称号
  { id: "renshusei", name: "練習生", cond: "練習会に初参加", p: f => n(f.pPlays, 1), practice: true },
  { id: "renshu-bancho", name: "練習番長", cond: "練習会で優勝1回", p: f => n(f.pWin, 1), practice: true },
  { id: "sparring", name: "スパーリング相手", cond: "練習会で3位以内を3回", p: f => n(f.pPod, 3), practice: true },
  { id: "himitsu-heiki", name: "秘密兵器", cond: "練習会で3位以内を3回とったあと、大会で入賞", p: f => n(f.secretWeapon ? 4 : Math.min(f.pPod, 3), 4), practice: true },
  { id: "shihan", name: "師範", cond: "練習会で優勝10回", p: f => n(f.pWin, 10), practice: true },
  // 猛者の中の猛者だけ
  { id: "grandmaster", name: "グランドマスター", cond: "入賞30回", p: f => n(f.podium, 30), mosa: true },
  { id: "kaikin-king", name: "皆勤王", cond: "大会・練習会に12回連続で参加", p: f => n(f.streak, 12), mosa: true },
  { id: "poker-god", name: "ポーカーの神", cond: "優勝20回", p: f => n(f.win1, 20), mosa: true },
  ...gachaNames("suf"),
  ...limitedNames("suf"),
  ...evNames("suf"),
  { id: "collector", name: "コレクター", cond: "称号を10個集める", p: f => n(f.count, 10), meta: true },
  { id: "completer", name: "コンプリーター", cond: "称号を全部集める", p: f => n(f.count, f.total), meta: true },
];

/* やり込み称号（銅→銀→金） */
export const BADGES = [
  { id: "kaikin-road", name: "皆勤への道", unit: "回参加（大会・練習会）", steps: [10, 30, 100], v: f => f.plays },
  { id: "podium-hunter", name: "表彰台ハンター", unit: "回入賞", steps: [1, 5, 15], v: f => f.podium },
  { id: "throne", name: "王座", unit: "回優勝", steps: [1, 3, 10], v: f => f.win1 },
  { id: "savings", name: "コツコツ貯金", unit: "SP（累計）", steps: [1000, 10000, 100000], v: f => f.earned },
  { id: "streak", name: "連続出場", unit: "回連続で参加（大会・練習会）", steps: [3, 12, 24], v: f => f.streak },
  { id: "suits", name: "スート図鑑", unit: "種類", steps: [2, 3, 4], v: f => f.suits, note: "♠優勝 ♥友だち紹介 ♦チップ交換 ♣お手伝い" },
  { id: "rankup", name: "ランクアップ", unit: "段階あげた（最高ランク）", steps: [5, 10, 15], v: f => f.stepIdx },
  { id: "ranked-warrior", name: "ランクマッチ戦士", unit: "試合", steps: [10, 50, 200], v: f => f.rp.games },
  { id: "rp-hunter", name: "RPハンター", unit: "RP（増えた分の合計）", steps: [1000, 5000, 20000], v: f => f.rp.plus },
  { id: "itadaki", name: "頂への道", unit: "RP（最高）", steps: [2300, 3300, 4600], v: f => f.rpBest, note: "銅＝GOLD・銀＝PLATINUM・金＝BLACK に届く" },
  { id: "lv-craft", name: "レベル職人", unit: "レベル", steps: [10, 30, 99], v: f => f.level, note: "金になると「👑 Lv.99」の勲章" },
  { id: "star-collector", name: "星の収集家", unit: "★", steps: [1, 5, 10], v: f => f.star, note: "Lv.99のあと、★が増えるたびに" },
  { id: "award-collector", name: "特別賞コレクター", unit: "種類", steps: [1, 5, 12], v: f => f.awards, note: "運営特別賞を集める" },
  { id: "title-collector", name: "称号コレクター", unit: "個", steps: [10, 25, 0], v: f => f.count, meta: true }, // 0 = 全部
];
export const MEDAL = ["", "銅", "銀", "金"];

/* 隠し称号（手に入れるまで条件は秘密） */
export const HIDDEN = [
  { id: "h-founder", name: "創設メンバー", cond: "第0回大会に参加した", ok: f => f.founder },
  { id: "h-ruby", name: "RUBY", cond: "ランクマッチで 7,000 RP に到達した", ok: f => f.rpBest >= 7000 },
  { id: "h-renpa", name: "連覇", cond: "2大会連続で優勝した（練習会はのぞく）", ok: f => f.repeat },
  { id: "h-beginner", name: "ビギナーズラック", cond: "初めて出た大会（練習会はのぞく）で優勝した", ok: f => f.beginnerWin },
  { id: "h-lucky7", name: "ラッキー7", cond: "残高がぴったり 777 SP になった", ok: f => f.lucky7 },
  { id: "h-upset", name: "大番狂わせ", cond: "10人以上の大会で、初めて出た大会（練習会はのぞく）で優勝した", ok: f => f.upset },
];

const SEASON = m => (m >= 4 && m <= 6 ? "spring" : m >= 7 && m <= 9 ? "summer" : m >= 10 ? "autumn" : "winter");

/* その人の記録をまとめる。events は全イベント（watchEvents の結果） */
export function factsOf(p, events = []) {
  const s = statsOf(p), now = Date.now();
  const items = new Set([...(p.gacha || []), ...(p.limitedItems || [])]);
  const res = {}; (p.results || []).forEach(r => (res[r.eid] = r));
  const att = new Set(p.attended || []);
  Object.keys(res).forEach(id => att.add(id));
  const past = events.filter(e => e.date && new Date(e.date).getTime() <= now).sort((a, b) => a.date.localeCompare(b.date));
  let streak = 0, run = 0, podStreak = 0, prun = 0, repeat = false, prevWin = false, winStreak = 0, wrun = 0;
  // 練習会は「参加」だけ数える。順位（連覇・連勝・連続入賞・初参加優勝・大舞台）には入れない
  const practice = e => e && e.kind === "practice";
  const kindOfEid = {}; events.forEach(e => (kindOfEid[e.id] = e.kind));
  // 練習会の数字：参加・優勝・3位以内、と「練習で3回入賞したあと大会で入賞（秘密兵器）」
  let pPlays = 0, pWin = 0, pPod = 0, secretWeapon = false;
  for (const e of past) {
    if (att.has(e.id)) { run++; streak = Math.max(streak, run); } else run = 0;
    if (practice(e)) {
      const pr = res[e.id];
      if (att.has(e.id)) pPlays++;
      if (pr && pr.place === 1) pWin++;
      if (pr && pr.place <= 3) pPod++;
      continue; // 練習会は連勝・連続入賞を続けも途切れさせもしない
    }
    const r = res[e.id];
    if (pPod >= 3 && r && r.place <= 3) secretWeapon = true;
    if (r && r.place <= 3) { prun++; podStreak = Math.max(podStreak, prun); } else prun = 0;
    const win = !!(r && r.place === 1);
    if (win && prevWin) repeat = true;
    if (win) { wrun++; winStreak = Math.max(winStreak, wrun); } else wrun = 0;
    prevWin = win;
  }
  const season = new Set();
  events.forEach(e => { if (att.has(e.id) && e.date) season.add(SEASON(new Date(e.date).getMonth() + 1)); });
  const firstGame = past.find(e => att.has(e.id) && !practice(e)); // 初めて出た「大会」（練習会以外）
  const firstRes = firstGame && res[firstGame.id];
  const beginnerWin = !!(firstRes && firstRes.place === 1);
  const created = typeof p.createdAt === "number" ? p.createdAt : now;
  const f0best = rpBestOf(p); // ランクの称号は「最高RP」で判定（下がっても消えない）
  return {
    ...s, plays: s.join, podium: s.win1 + s.win2 + s.win3, earned: p.earned || 0,
    level: levelOf(p).star > 0 ? 99 : levelOf(p).lv, star: levelOf(p).star,
    streak, podStreak, repeat, season, winStreak, pPlays, pWin, pPod, secretWeapon,
    items, awards: AWARDS.filter(a => (p.awards || {})[a.id] > 0).length,
    days: Math.floor((now - created) / 864e5),
    // 創設期・創設メンバーは「大会」で数える（練習会は入れない）
    founding: past.filter(e => !practice(e)).slice(0, 4).some(e => att.has(e.id)),
    founder: (g => g.length > 0 && att.has(g[0].id))(past.filter(e => !practice(e))),
    bigStage: Object.values(res).filter(r => kindOfEid[r.eid] !== "practice" && r.n >= 20 && r.place <= 3).length,
    suits: (s.win1 ? 1 : 0) + (s.invite ? 1 : 0) + (s.exchange ? 1 : 0) + (s.help ? 1 : 0),
    stepIdx: Math.min(tierOf(f0best).idx, 15), bestIdx: tierOf(f0best).idx,
    rpBest: rpBestOf(p), rp: { games: 0, plus: 0, streak: 0, bestStreak: 0, top: 0, dark: 0, maxGain: 0, minus: 0, ...(p.rps || {}) },
    lucky7: !!s.lucky7,
    beginnerWin, upset: beginnerWin && firstRes.n >= 10,
    count: 0, total: 0, awardMap: p.awards || {},
  };
}

/* 図鑑の全項目を計算する。1項目＝1個（やり込みは銅・銀・金をそれぞれ1個と数える） */
export function collectionOf(p, events) {
  const f = factsOf(p, events);
  const build = () => {
    const names = [...PRE.map(t => ({ ...t, part: "pre" })), ...SUF.map(t => ({ ...t, part: "suf" }))].map(t => {
      const pr = t.p(f); return { ...t, prog: pr, got: pr.cur >= pr.max && pr.max > 0 };
    });
    const badges = BADGES.map(b => {
      const steps = b.steps.map(x => (x === 0 ? f.total : x)), v = b.v(f);
      const level = steps.filter(x => v >= x && x > 0).length;
      return { ...b, steps, value: v, level };
    });
    const hidden = HIDDEN.map(h => ({ ...h, got: !!h.ok(f) }));
    const awards = AWARDS.map(a => ({ ...a, got: (f.awardMap[a.id] || 0) > 0, times: f.awardMap[a.id] || 0 }));
    return { names, badges, hidden, awards };
  };
  // 1回目：コレクター系を除いた数を数える → 2回目：その数でコレクター系を判定
  let c = build();
  // extra（「無冠の」など、ほかの称号と同時に持てないもの）はコンプの数に入れない
  const baseGot = c.names.filter(t => !t.meta && !t.extra && t.got).length + c.badges.filter(b => !b.meta).reduce((a, b) => a + b.level, 0) + c.hidden.filter(h => h.got).length + c.awards.filter(a => a.got).length;
  const baseTotal = c.names.filter(t => !t.meta && !t.extra).length + c.badges.filter(b => !b.meta).length * 3 + c.hidden.length + c.awards.length;
  f.count = baseGot; f.total = baseTotal;
  c = build();
  const got = c.names.filter(t => !t.extra && t.got).length + c.badges.reduce((a, b) => a + b.level, 0) + c.hidden.filter(h => h.got).length + c.awards.filter(a => a.got).length;
  const total = c.names.filter(t => !t.extra).length + c.badges.length * 3 + c.hidden.length + c.awards.length;
  return { ...c, facts: f, got, total };
}

/* 手に入れた項目のキー（NEW表示・ゲット演出用） */
export function gotKeys(col) {
  return [
    ...col.names.filter(t => t.got).map(t => "n:" + t.id),
    ...col.badges.flatMap(b => Array.from({ length: b.level }, (_, i) => `b:${b.id}:${i + 1}`)),
    ...col.hidden.filter(h => h.got).map(h => "h:" + h.id),
    ...col.awards.filter(a => a.got).map(a => "a:" + a.id),
  ];
}
export function labelOfKey(col, k) {
  const [t, id, lv] = k.split(":");
  if (t === "n") { const x = col.names.find(y => y.id === id); return x ? { kind: x.part === "pre" ? "二つ名（前半）" : "二つ名（後半）", name: x.name } : null; }
  if (t === "b") { const x = col.badges.find(y => y.id === id); return x ? { kind: "やり込み称号", name: `${x.name}【${MEDAL[+lv]}】` } : null; }
  if (t === "a") { const x = col.awards.find(y => y.id === id); return x ? { kind: "運営特別賞", name: "🏆" + x.name } : null; }
  const x = col.hidden.find(y => y.id === id); return x ? { kind: "隠し称号", name: x.name } : null;
}

/* 表示する二つ名（手に入れていないものは出さない） */
export function twinName(p, col) {
  const pre = col.names.find(t => t.part === "pre" && t.id === p.tPre && t.got);
  const suf = col.names.find(t => t.part === "suf" && t.id === p.tSuf && t.got);
  return [pre && pre.name, suf && suf.name].filter(Boolean).join(" ");
}
/* 勲章の枠（3つ目）：特別賞・やり込み称号（いまの段階）・隠し称号から1つ
   保存するID：特別賞 "aw-…" / やり込み "b-<id>" / 隠し "h-…" */
export const MEDAL_ICON = ["", "🥉", "🥈", "🥇"];
export function medalOptions(col) {
  return [
    ...col.awards.filter(a => a.got).map(a => ({ id: a.id, group: "特別賞", label: "🏆" + a.name })),
    ...col.badges.filter(b => b.level > 0).map(b => ({ id: "b-" + b.id, group: "やり込み称号", label: `${MEDAL_ICON[b.level]}${b.name}【${MEDAL[b.level]}】` })),
    ...col.hidden.filter(h => h.got).map(h => ({ id: h.id, group: "隠し称号", label: "🔒" + h.name })),
  ];
}
export function medalLabel(p, col) { const o = medalOptions(col).find(x => x.id === p.tAward); return o ? o.label : ""; }
/* 会員証に出す称号（二つ名 ／ 勲章）。二つ名を「なし」にすると勲章だけになる */
export function fullTitle(p, col) {
  return [twinName(p, col), medalLabel(p, col)].filter(Boolean).join(" ／ ");
}
export { STEPS };
