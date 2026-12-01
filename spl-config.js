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
  { key: "join", label: "大会・練習会に参加", sp: 100 },
  { key: "first", label: "はじめての参加", sp: 50 },
  { key: "win1", label: "大会 1位", sp: 300 },
  { key: "win2", label: "大会 2位", sp: 200 },
  { key: "win3", label: "大会 3位", sp: 100 },
  { key: "invite", label: "友だちを紹介", sp: 100 },
  { key: "help", label: "運営のお手伝い", sp: 100 },
];

// ⑤ ランク：これまでに「もらった」SPの合計（累計獲得SP）で決まります。
//    チップに交換して残高が減っても、ランクは下がりません。
export const TIERS = [
  { id: "bronze", name: "BRONZE", min: 0 },
  { id: "silver", name: "SILVER", min: 300 },
  { id: "gold", name: "GOLD", min: 1000 },
  { id: "platinum", name: "PLATINUM", min: 3000 },
  { id: "black", name: "BLACK", min: 10000 },
  // 隠しランク：hidden のランクは、到達するまで一覧にも「次のランク」にも出ません
  { id: "ruby", name: "RUBY", min: 30000, hidden: true },
];

// ⑥ 称号：条件を満たすと自動で手に入り、プロフィールに1つ表示できます。
//    s は回数の記録（join=参加, win1〜3=入賞, invite=紹介, help=お手伝い, exchange=チップ交換）
export const TITLES = [
  { id: "first-step", name: "FIRST STEP", desc: "はじめて大会・練習会に参加", ok: s => s.join + s.first >= 1 },
  { id: "regular", name: "REGULAR", desc: "参加 5回", ok: s => s.join >= 5 },
  { id: "veteran", name: "VETERAN", desc: "参加 20回", ok: s => s.join >= 20 },
  { id: "challenger", name: "CHALLENGER", desc: "大会で3位以内に入る", ok: s => s.win1 + s.win2 + s.win3 >= 1 },
  { id: "champion", name: "CHAMPION", desc: "大会で優勝する", ok: s => s.win1 >= 1 },
  { id: "dynasty", name: "DYNASTY", desc: "大会で3回優勝する", ok: s => s.win1 >= 3 },
  { id: "community", name: "COMMUNITY", desc: "友だち紹介か運営のお手伝い", ok: s => s.invite + s.help >= 1 },
  { id: "stacker", name: "STACKER", desc: "はじめてチップに交換", ok: s => s.exchange >= 1 },
];

// ④ チップ交換
//    1 SP = CHIPS_PER_SP チップ。1回の大会で交換できる上限は MAX_SP_PER_EVENT。
//    上限があることで、ポイントを貯めた人だけが極端に有利にならないようにしています。
export const CHIPS_PER_SP = 100;
export const MAX_SP_PER_EVENT = 100;
// 運営ページの交換ボタン（SP）。この下の「数を指定」で1 SP単位にも調整できます
export const EXCHANGE_STEPS = [5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100];
