/* ===== トランスポーターズ 2026 記録サイト：画面の処理 =====
   データは data.js に入っています。画面の見た目は style.css、処理はこのファイルです。 */

/* ---------- 小さな道具 ---------- */
function esc(s){
  return String(s == null ? "" : s)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
// "0.333" → 0.333、"-.---" や "－" は null
function num(s){
  if (s === null || s === undefined) return null;
  const t = String(s).replace("－","").trim();
  if (t === "" || t.indexOf("-") === 0 && t.indexOf("-.") === 0) return null;
  const v = parseFloat(t);
  return isNaN(v) ? null : v;
}
// "31 1/3" → 31.333、"2/3" → 0.667、"34" → 34
function ip(s){
  if (s === null || s === undefined) return 0;
  const t = String(s).replace("－","").trim();
  if (!t) return 0;
  const parts = t.split(" ");
  if (parts.length === 2){
    const f = parts[1].split("/");
    return parseFloat(parts[0]) + (parseFloat(f[0]) / parseFloat(f[1]));
  }
  if (t.indexOf("/") > -1){
    const f = t.split("/");
    return parseFloat(f[0]) / parseFloat(f[1]);
  }
  const v = parseFloat(t);
  return isNaN(v) ? 0 : v;
}
// 打率などの表示（.333）
function rate(v, digits){
  if (v === null || v === undefined || isNaN(v)) return "-";
  const s = v.toFixed(digits === undefined ? 3 : digits);
  return s.replace(/^0\./, ".").replace(/^-0\./, "-.");
}
function fix(v, d){
  if (v === null || v === undefined || isNaN(v)) return "-";
  return v.toFixed(d === undefined ? 2 : d);
}
function pct(a, b){ return b ? (a / b) : 0; }
function short(d){ // 2026-03-15 → 3/15
  const p = d.split("-"); return (+p[1]) + "/" + (+p[2]);
}
function gameKind(g){ return (g.type || "").indexOf("公式") > -1 ? "公式戦" : "練習試合"; }
function scoreOf(g){
  const p = String(g.score || "0-0").split("-");
  return { rs: +p[0], ra: +p[1] };
}

/* ---------- データの整理 ---------- */
const ROSTER = {};
DATA.roster.forEach(p => { ROSTER[String(p.no)] = p; });
const PROFILE = DATA.profiles || {};
const GAMES = DATA.games.slice().sort((a,b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

const BAT = DATA.bat.map(r => ({
  no: String(r["背番号"]), name: r["選手名"],
  avg: num(r["打率"]), g: num(r["試合数"]), pa: num(r["打席数"]), ab: num(r["打数"]),
  h: num(r["安打"]), d2: num(r["二塁打"]), d3: num(r["三塁打"]), hr: num(r["本塁打"]),
  tb: num(r["塁打数"]), rbi: num(r["打点"]), r: num(r["得点"]), so: num(r["三振"]),
  bb: num(r["四球"]), hbp: num(r["死球"]), sac: num(r["犠打"]), sf: num(r["犠飛"]),
  sb: num(r["盗塁"]), obp: num(r["出塁率"]), slg: num(r["長打率"]), gdp: num(r["併殺打"]), err: num(r["失策"])
}));
const PIT = DATA.pit.map(r => ({
  no: String(r["背番号"]), name: r["選手名"],
  era: num(r["防御率"]), g: num(r["登板"]), gs: num(r["先発"]), cg: num(r["完投"]), sho: num(r["完封"]),
  w: num(r["勝利"]), l: num(r["敗戦"]), sv: num(r["セーブ"]), pctW: num(r["勝率"]),
  ip: ip(r["投球回数"]), h: num(r["被安打"]), hr: num(r["被本塁打"]), bb: num(r["与四球"]),
  hbp: num(r["与死球"]), so: num(r["奪三振"]), wp: num(r["暴投"]), bk: num(r["ボーク"]),
  r: num(r["失点"]), er: num(r["自責点"]), pitches: num(r["投球数"])
}));
function batOf(no){ return BAT.find(b => b.no === String(no)); }
function pitOf(no){ return PIT.find(p => p.no === String(no)); }
function nameOf(no){
  const p = ROSTER[String(no)];
  if (p) return p.name;
  const b = batOf(no) || pitOf(no);
  return b ? b.name : "";
}

/* 勝敗・得失点の集計 */
function summarize(list){
  let w=0,l=0,rs=0,ra=0;
  list.forEach(g => {
    const s = scoreOf(g);
    rs += s.rs; ra += s.ra;
    if (g.result === "勝") w++; else if (g.result === "敗") l++;
  });
  return { w, l, rs, ra, n: list.length };
}
const ALL = summarize(GAMES);
const OFFICIAL = summarize(GAMES.filter(g => gameKind(g) === "公式戦"));
const PRACTICE = summarize(GAMES.filter(g => gameKind(g) === "練習試合"));

/* チーム全体の打率・防御率 */
const TEAM_BAT = (() => {
  let h=0, ab=0;
  BAT.forEach(b => { if (b.h !== null && b.ab) { h += b.h; ab += b.ab; } });
  return { avg: pct(h, ab), h, ab };
})();
const TEAM_PIT = (() => {
  let er=0, ipS=0;
  PIT.forEach(p => { er += (p.er || 0); ipS += p.ip; });
  return { era7: ipS ? (er * 7 / ipS) : 0, er, ip: ipS };
})();

/* パワプロ風の能力（成績からの目安。公式の能力ではありません） */
const GRADE_TH = {
  meet:[.350,.300,.260,.220,.180],  power:[.600,.450,.350,.250,.150],
  eye:[.450,.400,.340,.290,.230],   run:[10,6,4,2,1],
  era:[1.5,2.5,3.5,4.5,6.0],        k9:[9,7,5.5,4,2.5],
  bb9:[2,3,4,5,6],                  stam:[40,30,20,10,5]
};
const GRADE_VAL = { S:100, A:82, B:64, C:46, D:28, E:12 };
function gradeOf(v, th, higher){
  const L = ["S","A","B","C","D"];
  for (let i=0;i<th.length;i++){
    if (higher ? v >= th[i] : v <= th[i]) return L[i];
  }
  return "E";
}
function batAbility(b){
  if (!b || !b.pa || b.pa < 10) return null;
  const k9 = null;
  return [
    { lab:"ミート（打率）", v:b.avg, g:gradeOf(b.avg, GRADE_TH.meet, true), shown: rate(b.avg) },
    { lab:"パワー（長打率）", v:b.slg, g:gradeOf(b.slg, GRADE_TH.power, true), shown: rate(b.slg) },
    { lab:"選球眼（出塁率）", v:b.obp, g:gradeOf(b.obp, GRADE_TH.eye, true), shown: rate(b.obp) },
    { lab:"走力（盗塁）", v:b.sb, g:gradeOf(b.sb, GRADE_TH.run, true), shown: (b.sb||0) + "個" }
  ];
}
function pitAbility(p){
  if (!p || p.ip < 5) return null;
  const k9v = p.so * 9 / p.ip;
  const bb9v = (p.bb || 0) * 9 / p.ip;
  return [
    { lab:"防御率", v:p.era, g:gradeOf(p.era, GRADE_TH.era, false), shown: fix(p.era) },
    { lab:"奪三振力（K/9）", v:k9v, g:gradeOf(k9v, GRADE_TH.k9, true), shown: fix(k9v,1) },
    { lab:"制球（BB/9）", v:bb9v, g:gradeOf(bb9v, GRADE_TH.bb9, false), shown: fix(bb9v,1) },
    { lab:"スタミナ（投球回）", v:p.ip, g:gradeOf(p.ip, GRADE_TH.stam, true), shown: fix(p.ip,1) + "回" }
  ];
}
function abilityHTML(list){
  if (!list) return '<p class="muted">この年の成績は規定に届いていないため、能力は表示していません。</p>';
  return list.map(a => `
    <div class="abil">
      <div class="lab">${esc(a.lab)}</div>
      <div class="bar"><i style="width:${GRADE_VAL[a.g]}%"></i></div>
      <div class="gr ${a.g}">${a.g}</div>
    </div>
    <div class="muted abil-val">${esc(a.shown)}</div>`).join("");
}

/* 選手ポイント（打撃・投手の各能力の平均。S=100 A=82 B=64 C=46 D=28 E=12） */
function pointGrade(p){ return p>=90 ? "S" : p>=75 ? "A" : p>=60 ? "B" : p>=45 ? "C" : p>=30 ? "D" : "E"; }
function playerScore(no){
  const b = batOf(no), pi = pitOf(no);
  const list = [
    ...(b && b.pa ? (batAbility(b) || []) : []),
    ...(pi && pi.ip ? (pitAbility(pi) || []) : [])
  ];
  if (!list.length) return null;
  const pts = Math.round(list.reduce((s,a) => s + GRADE_VAL[a.g], 0) / list.length);
  return { pts, g: pointGrade(pts) };
}

/* ---------- 画面の切り替え ---------- */
const tabs = document.querySelectorAll(".tab");
function showView(name){
  tabs.forEach(t => t.classList.toggle("active", t.dataset.view === name));
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + name));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
tabs.forEach(t => t.addEventListener("click", () => showView(t.dataset.view)));

/* ---------- モーダル ---------- */
const modal = document.getElementById("modal");
const modalBody = document.getElementById("modalBody");
function openModal(html){
  modalBody.innerHTML = html;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}
function closeModal(){
  modal.hidden = true;
  document.body.style.overflow = "";
}
document.getElementById("modalClose").addEventListener("click", closeModal);
modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

/* ---------- ホーム ---------- */
function formDots(list){
  return list.map(g => {
    const c = g.result === "勝" ? "w" : "l";
    return `<span class="dot ${c}" title="${short(g.date)} vs ${esc(g.opponent)} ${esc(g.score)}">${esc(g.result)}</span>`;
  }).join("");
}
function leaderBy(list, key, higher, minFn){
  const f = list.filter(x => x[key] !== null && (!minFn || minFn(x)));
  if (!f.length) return null;
  f.sort((a,b) => higher ? b[key]-a[key] : a[key]-b[key]);
  return f[0];
}
function renderHome(){
  const last = GAMES.slice(-10);
  const bLead = leaderBy(BAT, "avg", true, b => b.pa >= 20);
  const hLead = leaderBy(BAT, "hr", true, b => b.hr > 0);
  const pLead = leaderBy(PIT, "era", false, p => p.ip >= 10);
  const latest = GAMES[GAMES.length - 1];
  const latestBy = GAMES.filter(g => g.date === latest.date);

  const L = [];
  L.push(`
  <div class="card">
    <h2>2026 シーズン総合</h2>
    <div class="grid-4">
      <div class="tile red"><div class="k">通算成績</div><div class="v">${ALL.w}<small>勝</small> ${ALL.l}<small>敗</small></div></div>
      <div class="tile blue"><div class="k">勝率</div><div class="v">${rate(pct(ALL.w, ALL.w+ALL.l))}</div></div>
      <div class="tile yellow"><div class="k">得点 / 失点</div><div class="v">${ALL.rs}<small>/</small>${ALL.ra}</div></div>
      <div class="tile green"><div class="k">試合数</div><div class="v">${ALL.n}<small>試合</small></div></div>
    </div>
    <div class="grid-4" style="margin-top:14px">
      <div class="tile"><div class="k">公式戦</div><div class="v" style="font-size:16px">${OFFICIAL.w}勝${OFFICIAL.l}敗</div><div class="muted">得点 ${OFFICIAL.rs} / 失点 ${OFFICIAL.ra}</div></div>
      <div class="tile"><div class="k">練習試合</div><div class="v" style="font-size:16px">${PRACTICE.w}勝${PRACTICE.l}敗</div><div class="muted">得点 ${PRACTICE.rs} / 失点 ${PRACTICE.ra}</div></div>
      <div class="tile"><div class="k">チーム打率</div><div class="v" style="font-size:18px">${rate(TEAM_BAT.avg)}</div><div class="muted">安打 ${TEAM_BAT.h} / 打数 ${TEAM_BAT.ab}</div></div>
      <div class="tile"><div class="k">チーム防御率</div><div class="v" style="font-size:18px">${fix(TEAM_PIT.era7)}</div><div class="muted">7回換算</div></div>
    </div>
  </div>`);

  L.push(`
  <div class="card">
    <h2>直近10試合</h2>
    <div class="form">${formDots(last)}</div>
    <p class="muted" style="margin-top:8px">赤＝勝ち、青＝負け（新しい順ではなく、古い順に並んでいます）</p>
  </div>`);

  L.push(`
  <div class="card">
    <h2>今シーズンの注目選手</h2>
    <div class="grid-3">
      ${bLead ? `<div class="tile yellow"><div class="k">打率トップ（打席20以上）</div><div class="v">${rate(bLead.avg)}</div><div class="nm" style="font-weight:900">${esc(nameOf(bLead.no))}</div></div>` : ""}
      ${hLead ? `<div class="tile red"><div class="k">ホームラン最多</div><div class="v">${hLead.hr}<small>本</small></div><div style="font-weight:900">${esc(nameOf(hLead.no))}</div></div>` : ""}
      ${pLead ? `<div class="tile blue"><div class="k">防御率トップ（10回以上）</div><div class="v">${fix(pLead.era)}</div><div style="font-weight:900">${esc(nameOf(pLead.no))}</div></div>` : ""}
    </div>
  </div>`);

  L.push(`
  <div class="card">
    <h2>最新の試合（${short(latest.date)}）</h2>
    ${latestBy.map(g => gameRowHTML(g)).join("")}
    <p class="muted">試合結果の一覧は「試合結果」タブから見られます。</p>
  </div>`);

  document.getElementById("view-home").innerHTML = L.join("");
}

/* ---------- 試合結果 ---------- */
let gameFilter = "すべて";
function gameRowHTML(g){
  const s = scoreOf(g);
  const idx = GAMES.indexOf(g);
  return `
  <div class="game" data-idx="${idx}">
    <div class="date"><b>${short(g.date)}</b>${esc(g.time || "")}</div>
    <div class="opp">${esc(g.opponent)}<small>${esc(gameKind(g))}・${esc(g.venue || "")}</small></div>
    <div class="score">${s.rs}-${s.ra}<span class="res"><span class="badge ${g.result === "勝" ? "w" : "l"}">${esc(g.result)}</span></span></div>
  </div>`;
}
function renderGames(){
  const f = gameFilter;
  const list = GAMES.filter(g => f === "すべて" || gameKind(g) === f);
  const s = summarize(list);
  const chips = ["すべて","公式戦","練習試合"].map(k =>
    `<button class="chip ${k === f ? "on" : ""}" data-f="${k}">${k}</button>`).join("");
  document.getElementById("view-games").innerHTML = `
    <div class="card">
      <h2>試合結果（${ALL.n}試合）</h2>
      <div class="chips">${chips}</div>
      <p class="muted" style="margin:0 0 12px">表示中：${s.n}試合　${s.w}勝${s.l}敗　得点 ${s.rs} / 失点 ${s.ra}</p>
      ${list.slice().reverse().map(gameRowHTML).join("")}
      <p class="muted">行をタップすると、イニングの得点と選手の成績が見られます。</p>
    </div>`;
  document.querySelectorAll("#view-games .chip").forEach(c =>
    c.addEventListener("click", () => { gameFilter = c.dataset.f; renderGames(); }));
  document.querySelectorAll("#view-games .game").forEach(r =>
    r.addEventListener("click", () => openGame(+r.dataset.idx)));
}
function openGame(idx){
  const g = GAMES[idx];
  const s = scoreOf(g);
  let lineScore = "";
  if (Array.isArray(g.myRuns) && Array.isArray(g.oppRuns)){
    const n = Math.max(g.myRuns.length, g.oppRuns.length, 7);
    const heads = Array.from({length:n}, (_,i)=> `<th>${i+1}</th>`).join("");
    const cell = v => (v === null || v === undefined) ? "" : esc(v);
    lineScore = `
      <div class="tbl-wrap" style="margin-bottom:12px"><table class="tbl">
        <tr><th class="l">チーム</th>${heads}<th>計</th></tr>
        <tr><td class="l nm">トランスポーターズ</td>${Array.from({length:n},(_,i)=>`<td>${cell(g.myRuns[i])}</td>`).join("")}<td class="nm">${s.rs}</td></tr>
        <tr><td class="l nm">${esc(g.opponent)}</td>${Array.from({length:n},(_,i)=>`<td>${cell(g.oppRuns[i])}</td>`).join("")}<td class="nm">${s.ra}</td></tr>
      </table></div>`;
  }
  const bat = (g.batting || []);
  const pit = (g.pitching || []);
  const batRows = bat.map(b => `
    <tr class="${b.name && (b.name.indexOf("西江")>-1 && b.no==="8") ? "" : ""}">
      <td class="l nm">${esc(b.name)}</td><td>${esc(b.no)}</td><td>${esc(b.pos || "")}</td>
      <td>${esc(b.ab)}</td><td>${esc(b.h)}</td><td>${esc(b.rbi)}</td><td>${esc(b.r)}</td>
      <td>${esc(b.bb)}</td><td>${esc(b.so)}</td><td>${esc(b.sb)}</td><td>${esc(b.hr)}</td>
    </tr>`).join("");
  const pitRows = pit.map(p => `
    <tr>
      <td class="l nm">${esc(p.name)}</td><td>${esc(p.decision || "")}</td><td>${esc(p.ip)}</td>
      <td>${esc(p.h)}</td><td>${esc(p.r)}</td><td>${esc(p.er)}</td><td>${esc(p.so)}</td>
      <td>${esc(p.bb)}</td><td>${esc(p.pitches == null ? "-" : p.pitches)}</td>
    </tr>`).join("");
  openModal(`
    <div class="mhead">
      <div>
        <div class="muted">${esc(g.date)}${g.time ? "（" + esc(g.time) + "）" : ""}</div>
        <h2>vs ${esc(g.opponent)}</h2>
        <div class="muted">${esc(gameKind(g))}・${esc(g.venue || "")}${g.game_no ? "・" + esc(g.game_no) : ""}</div>
      </div>
    </div>
    <div class="mscore"><span>${s.rs}</span>-<span>${s.ra}</span>
      <span class="badge ${g.result === "勝" ? "w" : "l"}" style="font-size:18px;vertical-align:middle">${esc(g.result)}</span></div>
    ${lineScore}
    <div class="card" style="box-shadow:4px 4px 0 var(--navy)">
      <h3>打撃成績</h3>
      <p class="muted">番＝背番号、守＝守備、打＝打数、安＝安打、点＝打点、得＝得点、四＝四球、振＝三振、盗＝盗塁、本＝本塁打</p>
      ${bat.length ? `<div class="tbl-wrap"><table class="tbl">
        <tr><th class="l">選手</th><th>番</th><th>守</th><th>打</th><th>安</th><th>点</th><th>得</th><th>四</th><th>振</th><th>盗</th><th>本</th></tr>
        ${batRows}</table></div>` : '<p class="muted">この試合の打撃成績は記録されていません。</p>'}
    </div>
    <div class="card" style="box-shadow:4px 4px 0 var(--navy)">
      <h3>投手成績</h3>
      <p class="muted">回＝投球回、被安＝被安打、失＝失点、自＝自責点、奪＝奪三振、四＝与四球、球数＝投球数</p>
      ${pit.length ? `<div class="tbl-wrap"><table class="tbl">
        <tr><th class="l">選手</th><th>勝敗</th><th>回</th><th>被安</th><th>失</th><th>自</th><th>奪</th><th>四</th><th>球数</th></tr>
        ${pitRows}</table></div>` : '<p class="muted">この試合の投手成績は記録されていません。</p>'}
    </div>
    ${g.batting_note ? `<p class="muted">${esc(g.batting_note)}</p>` : ""}
  `);
}

/* ---------- 選手 ---------- */
let PHOTOS = {};
function numHTML(no){
  const ph = PHOTOS[String(no)];
  if (!ph) return `<div class="num">${esc(no)}</div>`;
  return `<div class="num has-ph">${esc(no)}<img src="${esc(ph.url)}?t=${ph.t}" alt="" onerror="this.parentNode.classList.remove('has-ph');this.remove()"></div>`;
}
function renderPlayers(){
  const rows = DATA.roster.slice().sort((a,b) => (+a.no) - (+b.no)).map(p => {
    const no = String(p.no);
    const b = batOf(no), pi = pitOf(no);
    let bars = "";
    if (b && b.pa){
      const w = Math.min(100, ((b.avg || 0) / 0.5) * 100);
      bars += `<div class="prow-bar"><span>打率</span><div class="pb"><i style="width:${w}%"></i></div><b>${rate(b.avg)}</b></div>`;
    }
    if (pi && pi.ip){
      const w = Math.max(0, Math.min(100, (1 - (pi.era || 0) / 10) * 100));
      bars += `<div class="prow-bar"><span>防御率</span><div class="pb"><i style="width:${w}%"></i></div><b>${fix(pi.era)}</b></div>`;
    }
    if (!bars) bars = '<span class="muted">今季の記録はまだありません</span>';
    const sc = playerScore(no);
    const scoreLine = sc
      ? `<div class="pscore"><b>${sc.pts}<small>pt</small></b></div>`
      : `<div class="pscore none">ポイント：記録なし</div>`;
    bars = scoreLine + bars;
    return `
    <div class="prow" data-no="${esc(no)}">
      ${numHTML(no)}
      <div class="pinfo">
        <div class="pname">${esc(p.name)}</div>
        <div class="muted">${esc(p.position && p.position !== "（未表示）" ? p.position : "ポジション未表示")}　${esc(p.bats_throws || "")}</div>
      </div>
      <div class="pbars">${bars}</div>
    </div>`;
  }).join("");
  document.getElementById("view-players").innerHTML = `
    <div class="card">
      <h2>選手一覧（${DATA.roster.length}人・背番号順）</h2>
      <p class="muted">行をタップすると、能力（成績からの目安）と年度別の成績が見られます。ポイントは打撃と投手の各能力の平均です（S=100、A=82、B=64、C=46、D=28、E=12）。段階は、S 90以上、A 75以上、B 60以上、C 45以上、D 30以上、E 30未満です。</p>
      ${rows}
    </div>`;
  document.querySelectorAll("#view-players .prow").forEach(r =>
    r.addEventListener("click", () => openPlayer(r.dataset.no)));
}
function openPlayer(no){
  const r = ROSTER[String(no)] || {};
  const pr = PROFILE[String(no)] || {};
  const b = batOf(no), pi = pitOf(no);
  const per = pr.personal || {};
  const personal = [
    ["生年月日", per.birth], ["年齢", per.age], ["ニックネーム", per.nickname], ["投/打", per.bats_throws || r.bats_throws],
    ["野球歴", per.baseball_history], ["将来の夢", per.dream], ["趣味", per.hobby], ["好きな選手", per.favorite_player], ["好物", per.favorite_food]
  ].filter(x => x[1] && String(x[1]).trim() !== "");

  const batYears = (pr.batting_by_year || []).filter(x => (num(x.g) || 0) > 0 || (num(x.ab) || 0) > 0);
  const pitYears = (pr.pitching_by_year || []).filter(x => (num(x.g) || 0) > 0);

  const batTbl = batYears.length ? `
    <div class="tbl-wrap"><table class="tbl">
      <tr><th class="l">年度</th><th>背番号</th><th>打率</th><th>試合</th><th>打席</th><th>打数</th><th>安打</th><th>本塁打</th><th>打点</th><th>得点</th><th>盗塁</th><th>四球</th><th>三振</th><th>出塁率</th><th>長打率</th></tr>
      ${batYears.map(x => `<tr class="${x.year === "2026" ? "hl" : ""}">
        <td class="l nm">${esc(x.year)}</td><td>${esc(x.no)}</td><td>${esc(x.avg)}</td><td>${esc(x.g)}</td><td>${esc(x.pa)}</td>
        <td>${esc(x.ab)}</td><td>${esc(x.h)}</td><td>${esc(x.hr)}</td><td>${esc(x.rbi)}</td><td>${esc(x.r)}</td>
        <td>${esc(x.sb)}</td><td>${esc(x.bb)}</td><td>${esc(x.so)}</td><td>${esc(x.obp)}</td><td>${esc(x.slg)}</td></tr>`).join("")}
    </table></div>` : `<p class="muted">打撃の記録はありません。</p>`;

  const pitTbl = pitYears.length ? `
    <div class="tbl-wrap"><table class="tbl">
      <tr><th class="l">年度</th><th>防御率</th><th>登板</th><th>先発</th><th>勝</th><th>敗</th><th>投球回</th><th>被安打</th><th>与四球</th><th>奪三振</th><th>失点</th><th>自責点</th><th>投球数</th></tr>
      ${pitYears.map(x => `<tr class="${x.year === "2026" ? "hl" : ""}">
        <td class="l nm">${esc(x.year)}</td><td>${esc(x.era)}</td><td>${esc(x.g)}</td><td>${esc(x.gs)}</td>
        <td>${esc(x.w)}</td><td>${esc(x.l)}</td><td>${esc(x.ip)}</td><td>${esc(x.h)}</td><td>${esc(x.bb)}</td>
        <td>${esc(x.so)}</td><td>${esc(x.r)}</td><td>${esc(x.er)}</td><td>${esc(x.pitches)}</td></tr>`).join("")}
    </table></div>` : `<p class="muted">投手の記録はありません。</p>`;

  const sc0 = playerScore(no);
  const bat26 = b && b.pa ? batAbility(b) : null;
  const pit26 = pi && pi.ip >= 5 ? pitAbility(pi) : null;

  openModal(`
    <div class="mhead">
      ${numHTML(no)}
      <div>
        <h2>${esc(r.name || nameOf(no))}</h2>
        <div class="muted">${esc(r.kana || "")}　${esc(r.position && r.position !== "（未表示）" ? r.position : "")}　${esc(r.bats_throws || "")}</div>
      </div>
    </div>
    ${sc0 ? `<p class="pscore-big">総合 <b>${sc0.pts}pt</b></p>` : ""}
    ${personal.length ? `<div class="card"><h3>プロフィール</h3>${personal.map(x => `<div><b>${esc(x[0])}</b>：${esc(x[1])}</div>`).join("")}</div>` : ""}
    <div class="grid-2">
      <div class="card" style="box-shadow:4px 4px 0 var(--navy)">
        <h3>2026 打撃の能力</h3>
        ${b && b.pa ? abilityHTML(bat26) : '<p class="muted">2026年の打撃記録はまだありません。</p>'}
      </div>
      <div class="card" style="box-shadow:4px 4px 0 var(--navy)">
        <h3>2026 投手の能力</h3>
        ${pi && pi.ip ? abilityHTML(pit26) : '<p class="muted">2026年の投手記録はまだありません。</p>'}
      </div>
    </div>
    <div class="card" style="box-shadow:4px 4px 0 var(--navy)"><h3>年度別 打撃成績</h3>${batTbl}</div>
    <div class="card" style="box-shadow:4px 4px 0 var(--navy)"><h3>年度別 投手成績</h3>${pitTbl}</div>
    <p class="muted">ポイントと段階（S・A・B・C・D・E）は、成績から決めた目安です。公式の能力値ではありません。</p>
  `);
}

/* ---------- ランキング ---------- */
let rankTab = "bat";
function rankTitleHTML(t){
  const m = String(t).match(/^(.*?)（(.+)）$/);
  return m ? `${esc(m[1])}<small class="rk-sub">（${esc(m[2])}）</small>` : esc(t);
}
function rankTable(title, rows, cols){
  return `
    <div class="card" style="box-shadow:4px 4px 0 var(--navy)">
      <p class="rank-title">${rankTitleHTML(title)}</p>
      <div class="tbl-wrap"><table class="tbl">
        <tr><th>順位</th><th class="l">選手</th>${cols.map(c => `<th>${esc(c.h)}</th>`).join("")}</tr>
        ${rows.map((r,i) => `<tr class="${i===0 ? "hl" : ""}"><td class="nm">${i+1}</td><td class="l nm">${esc(nameOf(r.no))}</td>${cols.map(c => `<td>${esc(c.f(r))}</td>`).join("")}</tr>`).join("")}
      </table></div>
    </div>`;
}
function renderRanking(){
  const batRank = (key, title, minPa, f) => {
    const rows = BAT.filter(b => b.pa >= minPa && b[key] !== null).sort((a,b) => (b[key]-a[key]) || ((b.pa||0)-(a.pa||0))).slice(0,10);
    return rankTable(title, rows, [{h:"成績", f: f}]);
  };
  const pitRank = (key, title, minIp, asc, f) => {
    const rows = PIT.filter(p => p.ip >= minIp && p[key] !== null).sort((a,b) => asc ? a[key]-b[key] : b[key]-a[key]).slice(0,10);
    return rankTable(title, rows, [{h:"成績", f: f}]);
  };
  const tabsHTML = [["bat","打撃"],["pit","投手"]].map(([k,l]) =>
    `<button class="chip ${rankTab===k?"on":""}" data-t="${k}">${l}</button>`).join("");
  let body = "";
  if (rankTab === "bat"){
    body = `<div class="grid-2">
      ${batRank("avg","打率（打席20以上）",20, b => rate(b.avg))}
      ${batRank("hr","本塁打",1, b => b.hr + "本")}
      ${batRank("rbi","打点",1, b => b.rbi + "点")}
      ${batRank("sb","盗塁",1, b => b.sb + "個")}
    </div>`;
  } else {
    body = `<div class="grid-2">
      ${pitRank("era","防御率（投球回10回以上）",10,true, p => fix(p.era))}
      ${pitRank("so","奪三振",1,false, p => p.so + "個")}
      ${pitRank("w","勝利",1,false, p => p.w + "勝")}
      ${pitRank("ip","投球回",1,false, p => fix(p.ip,1) + "回")}
    </div>`;
  }
  document.getElementById("view-ranking").innerHTML = `
    <div class="card">
      <h2>ランキング</h2>
      <div class="chips">${tabsHTML}</div>
      ${body}
      <p class="muted">成績は公式の個人ページ（会員表示）の値です。</p>
    </div>`;
  document.querySelectorAll("#view-ranking .chip").forEach(c =>
    c.addEventListener("click", () => { rankTab = c.dataset.t; renderRanking(); }));
}

/* ---------- 分析 ---------- */
function renderAnalysis(){
  // 月別
  const months = {};
  GAMES.forEach(g => {
    const m = g.date.slice(0,7);
    months[m] = months[m] || { w:0, l:0 };
    if (g.result === "勝") months[m].w++; else if (g.result === "敗") months[m].l++;
  });
  const monthKeys = Object.keys(months).sort();
  const monthBars = monthKeys.map(m => {
    const v = months[m];
    return `<div class="mbar"><span>${+m.slice(5)}月</span>
      <div class="track"><div class="w" style="width:${pct(v.w, v.w+v.l)*100}%"></div><div class="l" style="width:${pct(v.l, v.w+v.l)*100}%"></div></div>
      <span>${v.w}勝${v.l}敗</span></div>`;
  }).join("");

  // 試合ごとの得点・失点
  const maxRun = Math.max(8, ...GAMES.map(g => Math.max(scoreOf(g).rs, scoreOf(g).ra)));
  const colsHTML = GAMES.map(g => {
    const s = scoreOf(g);
    const hr = (s.rs / maxRun) * 100, ar = (s.ra / maxRun) * 100;
    return `<div class="col" title="${short(g.date)} vs ${esc(g.opponent)} ${s.rs}-${s.ra}">
      <div class="pair"><div class="s rs" style="height:${hr}%"></div><div class="s ra" style="height:${ar}%"></div></div>
      <div class="lbl">${short(g.date)}</div></div>`;
  }).join("");

  // 接戦・大差
  let close = {w:0,l:0}, big = {w:0,l:0}, shut = {w:0,l:0};
  GAMES.forEach(g => {
    const s = scoreOf(g);
    const d = Math.abs(s.rs - s.ra);
    const k = g.result === "勝" ? "w" : g.result === "敗" ? "l" : null;
    if (!k) return;
    if (d <= 1) close[k]++;
    if (d >= 5) big[k]++;
    if (s.ra === 0) shut[k]++;
  });

  // イニング別得点（イニングの記録がある試合のみ）
  const inn = [0,0,0,0,0,0,0];
  let innGames = 0;
  GAMES.forEach(g => {
    if (!Array.isArray(g.myRuns)) return;
    innGames++;
    g.myRuns.forEach((v,i) => { if (typeof v === "number" && i < 7) inn[i] += v; });
  });
  const innMax = Math.max(1, ...inn);
  const innHTML = inn.map((v,i) => `
    <div class="c"><span style="margin:0 0 4px">${v}</span><i style="height:${(v/innMax)*100}%"></i><span>${i+1}回</span></div>`).join("");
  const bestInn = inn.indexOf(Math.max(...inn)) + 1;

  // チームの特徴（数字から自動でまとめる）
  const bestMonth = monthKeys.slice().sort((a,b) => (months[b].w-months[b].l) - (months[a].w-months[a].l))[0];
  const bigWin = GAMES.filter(g => g.result === "勝").map(g => ({g, d: scoreOf(g).rs - scoreOf(g).ra})).sort((a,b)=> b.d - a.d)[0];
  const insights = [
    `通算は${ALL.w}勝${ALL.l}敗（勝率${rate(pct(ALL.w, ALL.w+ALL.l))}）。得点は${ALL.rs}点、失点は${ALL.ra}点で、1試合平均は得点${fix(pct(ALL.rs, ALL.n),1)}点・失点${fix(pct(ALL.ra, ALL.n),1)}点です。`,
    `1点差の接戦は${close.w}勝${close.l}敗。5点差以上の大差では${big.w}勝${big.l}敗です。接戦に強いかどうかは、この${close.w+close.l}試合の結果で見るとわかりやすくなります。`,
    `もっとも大きく勝った試合は ${short(bigWin.g.date)}（vs ${esc(bigWin.g.opponent)}・${scoreOf(bigWin.g).rs}-${scoreOf(bigWin.g).ra}）です。`,
    `もっとも勝ち越した月は${+bestMonth.slice(5)}月（${months[bestMonth].w}勝${months[bestMonth].l}敗）です。`,
    `イニング別の得点は${bestInn}回に最も多く入っています（${innGames}試合のイニング記録から集計）。`,
    `完封勝ちは${shut.w}試合、完封負けは${shut.l}試合です。`
  ];

  document.getElementById("view-analysis").innerHTML = `
    <div class="card">
      <h2>今シーズンの分析</h2>
      ${insights.map((t,i) => `<div class="insight ${i%3===1?"b":i%3===2?"r":""}">${t}</div>`).join("")}
      <p class="muted">文章と数字は、試合結果と個人の成績から自動でまとめています。</p>
    </div>

    <div class="grid-2">
      <div class="card">
        <h2>月別の勝敗</h2>
        ${monthBars}
        <div class="legend"><span class="lr">勝ち</span><span class="la">負け</span></div>
      </div>
      <div class="card">
        <h2>勝ち負けの内訳</h2>
        <div class="grid-3" style="gap:10px">
          <div class="tile"><div class="k">接戦（1点差）</div><div class="v" style="font-size:16px">${close.w}勝${close.l}敗</div></div>
          <div class="tile"><div class="k">大差（5点差以上）</div><div class="v" style="font-size:16px">${big.w}勝${big.l}敗</div></div>
          <div class="tile"><div class="k">完封</div><div class="v" style="font-size:16px">${shut.w}勝${shut.l}敗</div></div>
        </div>
        <p class="muted" style="margin-top:10px">完封は、相手の得点が0だった試合です。</p>
      </div>
    </div>

    <div class="card">
      <h2>試合ごとの得点と失点</h2>
      <div class="bars">${colsHTML}</div>
      <div class="legend"><span class="lr">得点</span><span class="la">失点</span></div>
    </div>

    <div class="card">
      <h2>イニング別の得点（合計）</h2>
      <div class="inn">${innHTML}</div>
      <p class="muted" style="margin-top:8px">イニングの記録が画面に出ていた試合（${innGames}試合）の合計です。</p>
    </div>
  `;
}

/* ---------- データ ---------- */
function renderNotes(){
  document.getElementById("view-notes").innerHTML = `
    <div class="card">
      <h2>データについて</h2>
      <ul class="note-list">
        <li>試合結果と選手の成績は、モモンガネットのトランスポーターズ公式ページ（会員表示）から集めた記録です。</li>
        <li>勝敗・得点・失点・個人成績の合計は、2026年の公式な集計表と照らし合わせています。</li>
        <li>個人の能力（S〜E）は、成績から決めた目安です。公式の能力値ではありません。</li>
        <li>確認中の項目があります。3月22日の試合（0-5）、6月7日の東近江戦（7-5）、11月8日の試合（9-6）は、一部の数字が確認中です。</li>
        <li>選手の写真は、まだこのページに入っていません。</li>
      </ul>
    </div>`;
}

/* ---------- ログイン ----------
   IDとパスワードは、そのままでは置かず、SHA-256のハッシュだけを置いています。 */
const AUTH_ID_HASH = "79cb5c5ff565dcaf7709e0c0b81f5e10b77698f383bc310f8b6fa2ec6d36b003";
const AUTH_PW_HASH = "a017519eb6acedf430f37291686533a457f2b42921d467cea5c0a3d81f585fbf";
async function sha256Hex(text){
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,"0")).join("");
}
function unlockSite(){
  document.getElementById("login").hidden = true;
  document.body.classList.add("unlocked");
  sessionStorage.setItem("torapo-auth", "1");
}
document.getElementById("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const id = document.getElementById("loginId").value.trim();
  const pw = document.getElementById("loginPw").value;
  const ok = (await sha256Hex(id)) === AUTH_ID_HASH && (await sha256Hex(pw)) === AUTH_PW_HASH;
  if (ok){
    unlockSite();
  } else {
    document.getElementById("loginError").hidden = false;
    document.getElementById("loginPw").value = "";
    document.getElementById("loginPw").focus();
  }
});
if (sessionStorage.getItem("torapo-auth") === "1") unlockSite();

/* ---------- 起動 ---------- */
document.getElementById("heroLeague").textContent = DATA.league + "　" + DATA.team;
renderHome();
renderGames();
renderPlayers();
renderRanking();
renderAnalysis();
renderNotes();

/* ---------- ホーム画面（ストリートファイター風） ---------- */
(function(){
  const E = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const last10 = GAMES.slice(-10);
  const w10 = last10.filter(g => g.result === "勝").length;
  const l10 = last10.length - w10;
  const total = ALL.w + ALL.l;
  const pctW = total ? Math.round(ALL.w / total * 100) : 0;
  const bLead = leaderBy(BAT, "avg", true, b => b.pa >= 20);
  const hLead = leaderBy(BAT, "hr", true, b => b.hr > 0);
  const pLead = leaderBy(PIT, "era", false, p => p.ip >= 10);
  const last = GAMES[GAMES.length-1];
  const html = `
  
  <div class="card">
    <h2>通算成績</h2>
    <div class="grid-2 rec-top" style="font-family:'Arial Black',sans-serif;font-style:italic;color:#FFC61A">
      <div><b style="color:#FFF;font-size:22px">${ALL.w}勝${ALL.l}敗</b></div>
      <div style="text-align:right">勝率 <b style="color:#FFF;font-size:22px">${rate(pct(ALL.w, total))}</b></div>
    </div>
    <div class="life"><i style="width:${pctW}%"></i><b>${ALL.w}勝 / ${total}試合</b></div>
    <div class="grid-2" style="margin-top:8px">
      <div class="tile"><div class="k">得点 / 失点</div><div class="v">${ALL.rs}<small>/</small>${ALL.ra}</div></div>
      <div class="tile"><div class="k">公式戦</div><div class="v" style="font-size:18px">${OFFICIAL.w}勝${OFFICIAL.l}敗</div></div>
      <div class="tile"><div class="k">練習試合</div><div class="v" style="font-size:18px">${PRACTICE.w}勝${PRACTICE.l}敗</div></div>
    </div>
  </div>
  <div class="card">
    <h2>注目選手</h2>
    ${bLead ? `<p class="hl-line"><span class="special">打率</span><b>${E(nameOf(bLead.no))}</b><span class="hl-val">${rate(bLead.avg)}<small>（打席20以上）</small></span></p>` : ""}
    ${hLead ? `<p class="hl-line"><span class="special">本塁打</span><b>${E(nameOf(hLead.no))}</b><span class="hl-val">${hLead.hr}本</span></p>` : ""}
    ${pLead ? `<p class="hl-line"><span class="special">防御率</span><b>${E(nameOf(pLead.no))}</b><span class="hl-val">${fix(pLead.era)}<small>（10回以上）</small></span></p>` : ""}
  </div>
  <div class="card">
    <h2>チームの数字</h2>
    <div class="grid-2">
      <div class="tile"><div class="k">チーム打率</div><div class="v">${rate(TEAM_BAT.avg)}</div></div>
      <div class="tile"><div class="k">チーム防御率</div><div class="v">${fix(TEAM_PIT.era7)}</div></div>
    </div>
    <p class="muted" style="margin:10px 0 0;font-size:11px">くわしくは「試合」「選手」「ランキング」へ。</p>
  </div>`;
  const bTop = (key,title,minPa,f) => {
    const rows = BAT.filter(b => b.pa >= minPa && b[key] !== null).sort((a,b) => (b[key]-a[key]) || ((b.pa||0)-(a.pa||0))).slice(0,3);
    return rankTable(title, rows, [{h:"成績", f}]);
  };
  const pTop = (key,title,minIp,asc,f) => {
    const rows = PIT.filter(p => p.ip >= minIp && p[key] !== null).sort((a,b) => asc ? a[key]-b[key] : b[key]-a[key]).slice(0,3);
    return rankTable(title, rows, [{h:"成績", f}]);
  };
  const rankHTML = `<div class="home-rank">
  <div class="home-sec">打撃ランキング（上位3人）</div>
  <div class="grid-2">
    ${bTop("avg","打率（打席20以上）",20, b => rate(b.avg))}
    ${bTop("hr","本塁打",1, b => b.hr + "本")}
    ${bTop("rbi","打点",1, b => b.rbi + "点")}
    ${bTop("sb","盗塁",1, b => b.sb + "個")}
  </div>
  <div class="home-sec">投手ランキング（上位3人）</div>
  <div class="grid-2">
    ${pTop("era","防御率（投球回10回以上）",10,true, p => fix(p.era))}
    ${pTop("so","奪三振",1,false, p => p.so + "個")}
    ${pTop("w","勝利",1,false, p => p.w + "勝")}
    ${pTop("ip","投球回",1,false, p => fix(p.ip,1) + "回")}
  </div>
  </div>`;
  document.getElementById("view-home").innerHTML = html + rankHTML;
})();


/* ---------- テーマ切替（ダーク／ライト） ---------- */
(function(){
  const root = document.documentElement;
  const btn = document.getElementById("themeBtn");
  const dark = document.getElementById("themeDark");
  const light = document.getElementById("themeLight");
  function apply(t){
    root.dataset.theme = t;
    const isLight = t === "light";
    btn.setAttribute("aria-checked", isLight ? "true" : "false");
    btn.setAttribute("aria-label", isLight ? "ダークモードに切り替え" : "ライトモードに切り替え");
    dark.classList.toggle("on", !isLight);
    light.classList.toggle("on", isLight);
  }
  let saved = "dark";
  try { saved = localStorage.getItem("torapo-theme") || "dark"; } catch(e) {}
  apply(saved);
  btn.addEventListener("click", () => {
    const next = root.dataset.theme === "light" ? "dark" : "light";
    apply(next);
    try { localStorage.setItem("torapo-theme", next); } catch(e) {}
  });
})();

/* 登録済みの選手写真を読み込み、選手の表示を更新する */
async function loadPhotos(){
  try {
    const r = await fetch("/api/photos", { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    PHOTOS = j.photos || {};
    renderPlayers();
  } catch(e) {}
}
loadPhotos();
