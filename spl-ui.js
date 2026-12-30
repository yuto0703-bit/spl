/* SPL 画面共通の部品（日付・プロフィールカード） */
import { levelOf, tierOf, statsOf, starStr } from "./spl-core.js";
// ランクの★を星の絵で（取った★は光る・まだの★は暗い）。★のないランクは null
export function starsEl(t, opts = {}) {
  if (!t || !t.star) return null;
  const box = document.createElement("span"); box.className = "stars" + (opts.big ? " big" : "");
  box.setAttribute("role", "img"); box.setAttribute("aria-label", `★${t.star}（3つ中）`);
  for (let i = 1; i <= 3; i++) {
    const im = document.createElement("img"); im.src = "star.webp"; im.alt = ""; im.width = 160; im.height = 144;
    im.className = "star" + (i <= t.star ? " on" : "") + (opts.pop && i === t.star ? " pop" : "");
    // 画像が読めないときは文字の★に
    im.onerror = () => { const sp = document.createElement("span"); sp.className = "startxt" + (i <= t.star ? " on" : ""); sp.textContent = i <= t.star ? "★" : "☆"; im.replaceWith(sp); };
    box.append(im);
  }
  return box;
}
import { collectionOf, fullTitle } from "./spl-titles.js";

export const fmt = n => Number(n || 0).toLocaleString("ja-JP");

/* 名前の頭文字の丸（ランク色） */
export function initialNode(name, tierId, size = 34) {
  const d = document.createElement("span"); d.className = "av t-" + (tierId || "bronze");
  d.style.width = d.style.height = size + "px"; d.style.fontSize = Math.round(size * 0.46) + "px";
  d.textContent = (String(name || "?").trim()[0] || "?").toUpperCase();
  return d;
}

const W = ["日", "月", "火", "水", "木", "金", "土"];
export function fmtWhen(s) {
  if (!s) return "";
  const d = new Date(s); if (isNaN(d)) return s;
  return `${d.getMonth() + 1}/${d.getDate()}(${W[d.getDay()]}) ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
export function fmtStamp(ms) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/* 戦績のまとめ */
export function recordOf(p) {
  const s = statsOf(p), res = (p.results || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const best = res.length ? Math.min(...res.map(r => r.place)) : null;
  return { plays: s.join, wins: s.win1, podium: s.win1 + s.win2 + s.win3, best, res };
}

/* 他の人にも見せるプロフィールカード */
export function profileCard(p, events = []) {
  const t = tierOf(p), rec = recordOf(p), col = collectionOf(p, events), twin = fullTitle(p, col);
  const box = document.createElement("div"); box.className = "pcard " + t.id;
  const tier = document.createElement("p"); tier.className = "ptier";
  const se = starsEl(t);
  tier.textContent = `${levelOf(p).label} ・ ${t.name}` + (se ? "" : " " + starStr(t));
  if (se) tier.append(se);
  tier.append((typeof p.rp === "number" ? ` ${p.rp.toLocaleString("ja-JP")}RP` : "") + (p.grade ? " ・ " + p.grade : ""));
  const nm = document.createElement("p"); nm.className = "pname"; nm.textContent = p.name;
  box.append(tier, nm);
  if (twin) { const b = document.createElement("p"); b.className = "titlebadge"; b.textContent = twin; box.append(b); }
  const st = document.createElement("div"); st.className = "pstats";
  [["参加", rec.plays + "回"], ["優勝", rec.wins + "回"], ["入賞", rec.podium + "回"], ["称号", `${col.got}/${col.total}`]].forEach(([k, v]) => {
    const c = document.createElement("span"); const b = document.createElement("b"); b.textContent = v; const s2 = document.createElement("small"); s2.textContent = k; c.append(b, s2); st.append(c);
  });
  box.append(st);
  // 戦績：メダルの数・自己ベスト・最近の結果
  if (rec.res.length || rec.plays) {
    const s = statsOf(p), wr = document.createElement("div"); wr.className = "prec";
    const md = document.createElement("p"); md.className = "prec-md";
    [`🥇 優勝 ${s.win1}`, `🥈 2位 ${s.win2}`, `🥉 3位 ${s.win3}`, rec.best ? `自己ベスト ${rec.best}位` : ""].filter(Boolean).forEach(t => { const sp = document.createElement("span"); sp.textContent = t; md.append(sp); });
    wr.append(md);
    if (rec.res.length) {
      const ul = document.createElement("ul"); ul.className = "prec-list";
      rec.res.slice(0, 5).forEach(r => {
        const li = document.createElement("li");
        const d = document.createElement("span"); d.className = "prec-d"; d.textContent = (r.date || "").slice(5, 10).replace("-", "/");
        const n = document.createElement("span"); n.className = "prec-n"; n.textContent = r.ev || "";
        const pl = document.createElement("b"); pl.className = "prec-p" + (r.place <= 3 ? " m" + r.place : ""); pl.textContent = `${r.place}位` + (r.n ? `/${r.n}人` : "");
        li.append(d, n, pl);
        if (typeof r.rp === "number") { const rp = document.createElement("small"); rp.className = "prec-rp " + (r.rp >= 0 ? "up" : "down"); rp.textContent = `${r.rp >= 0 ? "+" : ""}${r.rp}RP`; li.append(rp); }
        ul.append(li);
      });
      wr.append(ul);
    }
    box.append(wr);
  }
  return box;
}
