/* =====================================================================
   お年玉スクラッチ（1月だけ）
   ・週に1枚（月曜はじまり）。9マスのうち3マスを削ると、そのマスのごほうびがもらえる
   ・ごほうびは「削りはじめた順番」で決まる（どのマスを選んでも確率は同じ。マスの場所で得はしない）
   ・まだ触っていないマスの下は何も描かない（触った瞬間に中身が決まるので、削っている途中で変わらない）
   ・削らなかったマスは、あとで「ほかのマスの中身」として見せるだけ
   ・firestore.rules の scOpen()・scVal() と同じ値にそろえる
   ===================================================================== */
import { dayNumber, seeded, demoForced, isDemoCfg } from "./spl-gacha.js";

export const SCRATCH = { from: 20819, to: 20849, cells: 9, picks: 3 }; // 2027/1/1〜1/31
// w＝出やすさ（合計100）
export const SC_PRIZES = [
  { id: "sp30", sp: 30, w: 30, label: "30 SP", icon: "🧧" },
  { id: "sp50", sp: 50, w: 22, label: "50 SP", icon: "🧧" },
  { id: "sp80", sp: 80, w: 12, label: "80 SP", icon: "💰" },
  { id: "sp100", sp: 100, w: 7, label: "100 SP", icon: "💰" },
  { id: "sp200", sp: 200, w: 2, label: "200 SP", icon: "👑" },
  { id: "t", tk: "t", w: 13, label: "ガチャチケット", icon: "🎟" },
  { id: "r", tk: "r", w: 7, label: "RR以上確定チケット", icon: "✨" },
  { id: "s", tk: "s", w: 6, label: "SR以上確定チケット", icon: "🌟" },
  { id: "y", tk: "y", w: 1, label: "新春ガチャ 無料1回", icon: "🎍" },
];
export const scPrize = id => SC_PRIZES.find(p => p.id === id);
export const weekOf = (day = dayNumber()) => Math.floor((day + 3) / 7); // 月曜はじまりの週の番号
export const scratchOpen = (day = dayNumber()) => demoForced("ny") || (day >= SCRATCH.from && day <= SCRATCH.to);
// 期間の最後の日の週を過ぎたら、もう削れない
export const scratchWeeksLeft = (day = dayNumber()) => weekOf(SCRATCH.to) - weekOf(day) + 1;
function pick(rnd) {
  let x = rnd() * 100;
  for (const p of SC_PRIZES) { if (x < p.w) return p; x -= p.w; }
  return SC_PRIZES[0];
}
// デモだけ：「もう1枚削る」を押すたびに中身が変わるように、数字を足す
const salt = () => { if (!isDemoCfg) return ""; try { return localStorage.getItem("spl-demo-scsalt") || ""; } catch { return ""; } };
export const bumpDemoSalt = () => { try { localStorage.setItem("spl-demo-scsalt", String(Date.now())); } catch {} };
/* k 回目（0〜2）に削ったマスの中身 */
export const scratchPick = (uid, wk, k) => pick(seeded(`${uid}:sc${wk}:pick${k}${salt()}`));
/* 削らなかったマス（場所 i）の中身：見せるだけ */
export const scratchOther = (uid, wk, i) => pick(seeded(`${uid}:sc${wk}:cell${i}${salt()}`));
/* 3マスのごほうびをまとめる */
export function scratchResult(uid, wk) {
  const p = [0, 1, 2].map(k => scratchPick(uid, wk, k));
  return { p: p.map(x => x.id), sp: p.reduce((a, x) => a + (x.sp || 0), 0), prizes: p };
}
/* そのカードでもらえるチケットのID（sc t|r|s|y 何マス目 - 週） */
export const scratchTicketIds = (card, kind) => (card.p || []).map((id, i) => (id === kind ? `sc${kind}${i + 1}-${card.wk}` : null)).filter(Boolean);
