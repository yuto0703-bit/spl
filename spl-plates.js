/* =====================================================================
   ネームプレート：ランキング・イベントの参加者一覧で、名前の行の見た目が変わる
   ・自動で上がるもの（ランク・優勝・参加・入賞）：条件に合わせて絵が変わる（絵は spl-art-plates.js）
   ・特別：条件を満たすともらえる（大理石・サイバー）
   ・ガチャ：いつものガチャ（SSR）・クリスマスガチャ（SSR）で出る（見た目は spl-member.css の .np-◯◯）
   ・持っていないプレートは、プロフィールでは名前も絵も見せない（数だけ）
   ===================================================================== */
import { tierOf } from "./spl-core.js";
import { SUIT_ART } from "./spl-art-suits.js";

export const PLATES = [
  // 自動で上がるもの
  { id: "rank", name: "ランク", route: "auto", note: "そのときのランクに合わせて絵が変わる" },
  { id: "win", name: "優勝", route: "auto", steps: [[1, "王冠"], [3, "二冠"], [10, "覇者"]], unit: n => `あと${n}回 優勝`, val: f => f.win1 || 0 },
  { id: "join", name: "参加", route: "auto", steps: [[10, "炎"], [30, "業火"], [100, "不死鳥"]], unit: n => `あと${n}回 参加`, val: f => f.plays || 0 },
  { id: "podium", name: "入賞", route: "auto", steps: [[3, "銅メダル"], [10, "銀メダル"], [30, "金メダル"]], unit: n => `あと${n}回 3位以内に入る`, val: f => (f.win1 || 0) + (f.win2 || 0) + (f.win3 || 0) },
  // 特別
  { id: "marble", name: "大理石", route: "special", cond: "レベル30", ok: f => (f.level || 0) >= 30 },
  { id: "cyber", name: "サイバー", route: "special", cond: "称号50個", ok: (f, col) => (col ? col.got : 0) >= 50 },
  // いつものガチャ（SSR）
  { id: "neonr", name: "ネオン（赤）", route: "daily" },
  { id: "neonb", name: "ネオン（青）", route: "daily" },
  { id: "aurora", name: "オーロラ", route: "daily" },
  { id: "glitch", name: "グリッチ", route: "daily" },
  { id: "stained", name: "ステンドグラス", route: "daily" },
  { id: "heart", name: "ハート", route: "daily" },
  { id: "wa", name: "和柄（青海波）", route: "daily" },
  { id: "check", name: "チェッカーフラッグ", route: "daily" },
  // クリスマスガチャ（SSR・期間限定）
  { id: "snow", name: "スノー", route: "xmas" },
  { id: "illum", name: "イルミネーション", route: "xmas" },
  // 新春ガチャ（ROYAL・期間限定）：札姫 の4人。絵は spl-art-suits.js
  { id: "shizuku", name: "スペード 刀祢シズク（正月）", route: "newyear", suit: true },
  { id: "akane", name: "ハート 心野アカネ（正月）", route: "newyear", suit: true },
  { id: "mirei", name: "ダイヤ 綺羅ミレイ（正月）", route: "newyear", suit: true },
  { id: "nono", name: "クラブ 葉山ノノ（正月）", route: "newyear", suit: true },
];
export const plateOf = id => PLATES.find(p => p.id === id);
export const ROUTE_NAME = { auto: "自動で上がる", special: "特別", daily: "いつものガチャ", xmas: "クリスマスガチャ", newyear: "新春ガチャ" };

/* ガチャの景品IDからプレートのIDへ（いつものガチャ "pl-◯◯"、期間限定ガチャ "xm-pl◯◯"・"ny-pl◯◯"） */
export const plateFromItem = id => (typeof id !== "string" ? "" : id.startsWith("pl-") ? id.slice(3) : /^(xm|ny)-pl/.test(id) ? id.slice(5) : "");
export const suitArt = id => SUIT_ART[id] || null;

/* 段階のあるプレートの、今の段階（0＝まだ、1〜3） */
export function stepOf(pl, f) {
  if (!pl.steps || !f) return 0;
  const v = pl.val(f); let s = 0;
  pl.steps.forEach(([need], i) => { if (v >= need) s = i + 1; });
  return s;
}
/* 今の段階の名前と、次の段階までの説明 */
export function stepInfo(pl, f, p) {
  if (pl.id === "rank") { const t = tierOf(p); return { name: t.label, next: "" }; }
  if (!pl.steps) return { name: pl.name, next: "" };
  const s = stepOf(pl, f), v = pl.val(f), nx = pl.steps[s];
  return { name: s ? pl.steps[s - 1][1] : "", next: nx ? "次の段階まで：" + pl.unit(nx[0] - v) : "いちばん上の段階" };
}

/* 持っているプレート：ガチャで出たもの（景品のID）＋ 条件を満たしたもの（col は collectionOf の結果、p はその人） */
export function ownedPlates(itemIds, col, p) {
  const out = new Set();
  for (const id of itemIds || []) { const k = plateFromItem(id); if (k && plateOf(k)) out.add(k); }
  const f = col && col.facts;
  if (f) {
    if ((f.rp && f.rp.games) || (p && typeof p.rp === "number")) out.add("rank");
    for (const pl of PLATES) {
      if (pl.steps && stepOf(pl, f) > 0) out.add(pl.id);
      if (pl.ok && pl.ok(f, col)) out.add(pl.id);
    }
  }
  return out;
}

/* 見た目のキー：絵のプレートは "art:gold2" のように、CSSのプレートはそのまま id */
const ART_TIER = { bronze: "bronze", silver: "silver", gold: "gold", platinum: "platinum", black: "black", ruby: "ruby", legend: "ruby" };
const ART_STEP = { win: "win", join: "join", podium: "podium" };
export function plateLook(id, f, p) {
  if (id === "rank") { const t = tierOf(p), base = ART_TIER[t.id] || "bronze"; return "art:" + (base === "ruby" ? "ruby" : base + (t.star || 1)); }
  if (ART_STEP[id]) { const s = stepOf(plateOf(id), f); return s ? "art:" + ART_STEP[id] + s : ""; }
  return plateOf(id) ? id : "";
}

/* 行（li など）にプレートの見た目を付ける。look は plateLook の結果。art は spl-art-plates.js の PLATE_ART、girl はサイバーの女の子の絵 */
// 行の高さに合わせて絵の枠を計算するので、まだ見えていない（高さ0）ときや、あとで高さが変わったときは測り直す
const plateRO = typeof ResizeObserver === "function" ? new ResizeObserver(es => es.forEach(e => {
  const el = e.target, st = el._plate; if (!st) return;
  const h = el.offsetHeight; if (h && h !== st.h) applyPlate(el, st.look, st.art, st.girl);
})) : null;
export function applyPlate(el, look, art, girl) {
  if (plateRO) { if (look && (look.startsWith("art:") || SUIT_ART[look])) { el._plate = { look, art, girl, h: el.offsetHeight }; plateRO.observe(el); } else { el._plate = null; plateRO.unobserve(el); } }
  [...el.classList].filter(c => c === "np" || c.startsWith("np-")).forEach(c => el.classList.remove(c));
  el.querySelectorAll(":scope > .np-girl").forEach(x => x.remove());
  el.style.removeProperty("--b1"); el.style.removeProperty("--b2");
  el.style.removeProperty("border-image"); el.style.removeProperty("--npr");
  if (!look) return;
  if (look.startsWith("art:")) {
    const a = art && art[look.slice(4)]; if (!a) return;
    if (a.v2) { // v4.0：札姫と同じ形（右の300pxに飾り）
      el.classList.add("np", "np-suit", "np-art2");
      const H = el.offsetHeight || 80, k = H / a.h, T = Math.round(30 * a.h / 160), R = a.r;
      el.style.setProperty("--b1", a.b || "#000"); el.style.setProperty("--b2", a.b || "#000");
      el.style.borderImage = `url(${a.src}) ${T} ${R} ${T} ${T} fill / ${(T * k).toFixed(1)}px ${(R * k).toFixed(1)}px ${(T * k).toFixed(1)}px ${(T * k).toFixed(1)}px stretch`;
      return;
    }
    const H = el.offsetHeight || 64, k = H / a.h, T = Math.round(a.w * 0.0166), L = Math.round(a.w * 0.046), R = a.r;
    el.classList.add("np", "np-art");
    el.style.borderImage = `url(${a.src}) ${T} ${R} ${T} ${L} fill / ${(T * k).toFixed(1)}px ${(R * k).toFixed(1)}px ${(T * k).toFixed(1)}px ${(L * k).toFixed(1)}px stretch`;
    el.style.setProperty("--npr", Math.round(Math.max(16, (a.d || 0) * k + 10)) + "px"); // RPを右の飾りより左に置く
    return;
  }
  const sa = SUIT_ART[look];
  if (sa) { // 札姫：金の縁の紺のプレート（右はしに胸から上の絵）を、行の大きさに合わせて伸ばす
    el.classList.add("np", "np-suit"); // 先にクラスを付けて、行の高さ（80px）が決まってから測る
    const H = el.offsetHeight || 80, k = H / 160, T = 30, R = 300;
    el.style.setProperty("--b1", sa.b1); el.style.setProperty("--b2", sa.b2);
    el.style.borderImage = `url(${sa.row}) ${T} ${R} ${T} ${T} fill / ${(T * k).toFixed(1)}px ${(R * k).toFixed(1)}px ${(T * k).toFixed(1)}px ${(T * k).toFixed(1)}px stretch`;
    return;
  }
  el.classList.add("np", "np-" + look);
  if (look === "cyber" && girl) { const i = document.createElement("img"); i.className = "np-girl"; i.src = girl; i.alt = ""; el.append(i); }
}
