/* =====================================================================
   SPL 会員システムの設定
   ここを書き換えると、ポイントの付与量や交換レートが変わります。
   ===================================================================== */

// ① Firebase の設定（SETUP.md の手順で取得して貼り付け）
//    apiKey が "YOUR_API_KEY" のままだと「デモモード」で動きます。
//    デモモードはこの端末のブラウザにだけ保存される試用版です。
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDvgCES14urotcBL1kVoMpKcFmJCPk9s3k",
  authDomain: "spl-poker.firebaseapp.com",
  projectId: "spl-poker",
  storageBucket: "spl-poker.firebasestorage.app",
  messagingSenderId: "102520804762",
  appId: "1:102520804762:web:789e0c3da0ee95b8a8d623",
};

// ② 新規登録ボーナス（firestore.rules の WELCOME と同じ値にすること）
export const WELCOME_SP = 50;

// ③ 運営ページの「ワンタップ付与」ボタン
//    key は称号の判定に使います（変えないでください）
export const GRANT_PRESETS = [
  { key: "join", label: "学内大会に参加", sp: 150 },
  { key: "first", label: "はじめての参加", sp: 100 },
  { key: "win1", label: "学内大会 1位", sp: 300 },
  { key: "win2", label: "学内大会 2位", sp: 200 },
  { key: "win3", label: "学内大会 3位", sp: 150 },
  { key: "invite", label: "友だちを紹介", sp: 100 },
  { key: "help", label: "運営のお手伝い", sp: 100 },
];

// ③-2 イベントの種類ごとのSP（受付で「参加」、結果の登録で「順位」のSPが自動で付きます）
//    places は 1位・2位・3位、top8 は 4〜8位。
//    major（県・全国レベル）で8位以内に入ると、隠しランク LEGEND の条件にもなります。
export const EVENT_KINDS = [
  { id: "practice", label: "練習会", join: 100, places: [0, 0, 0], top8: 0 },
  { id: "campus", label: "学内大会", join: 150, places: [300, 200, 150], top8: 50 },
  { id: "outside", label: "学外・他大学の大会", join: 200, places: [800, 500, 300], top8: 150 },
  { id: "major", label: "県・全国レベルの大会", join: 300, places: [1500, 1000, 600], top8: 300 },
];

// ⑤ ランク：これまでに「もらった」SPの合計（累計獲得SP）で決まります。
//    各ランクは★1〜★3の3段階（stars は★1・★2・★3になる累計SP）。
//    チップに交換して残高が減っても、ランクは下がりません。
export const TIERS = [
  // v3.1から、ランクは「ランクマッチのRP」で決まります（全員 1,000 RP＝BRONZE★1 からスタート）
  { id: "bronze", name: "BRONZE", stars: [1000, 1100, 1200] },
  { id: "silver", name: "SILVER", stars: [1300, 1450, 1600] },
  { id: "gold", name: "GOLD", stars: [2300, 2600, 2900] },
  { id: "platinum", name: "PLATINUM", stars: [3300, 3700, 4100] },
  { id: "black", name: "BLACK", stars: [4600, 5200, 5800] },
  // 隠しランク：到達するまで一覧にも「次のランク」にも出ません（★なし）
  { id: "ruby", name: "RUBY", stars: [7000], hidden: true },
];
// RUBY のさらに上の特別枠「LEGEND」（SPでは上がりません）
//   ・RUBY に到達して、県・全国レベルの大会で8位以内に入った人
//   ・または、運営特別賞「殿堂入り」を贈られた人

// ⑥ 称号（二つ名・やり込み・隠し）の名前と条件は spl-titles.js にあります。

// ④ チップ交換
//    1 SP = CHIPS_PER_SP チップ。
//    交換の上限は大会ごとに運営ページのイベント設定で決めます。
//    MAX_SP_PER_EVENT は「イベントで上限を決めていないとき」の上限です。
export const CHIPS_PER_SP = 100;
export const MAX_SP_PER_EVENT = 100;

// ⑤ 事前申込ボーナス：イベントの前日までにアプリで申し込んだ人は、受付のときにこのSPが上乗せされる（0 で なし）
export const EARLY_SP = 0;   // v4.0 でなし（0 のあいだは画面にも出ません）
// ランクマッチを何戦かに分けた日に、全部の戦に出た人へのSP（勝ち逃げより残ったほうが得になるように）
export const FULL_SP = 50;
// 運営ページの交換ボタン（SP）。この下の「数を指定」で1 SP単位にも調整できます
export const EXCHANGE_STEPS = [5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100];

// ⑤ ランクマッチ（RP）
//    スタートのチップから増えた分・減った分が RP になります（スタートの1%＝1RP。10,000点なら100点、200コインなら2コインで1RP。練習会は×0.5）
//    最後まで残った人（0点でない人）は +5、1回で動くRPは ±300 まで、1,000 RP（BRONZE★1）より下がらない
export const RANKED = { startRp: 1000, startChips: 10000, rpPerStart: 100, practiceMult: 0.5, survive: 5, cap: 300 };

