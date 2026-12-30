/* 管理画面：選手の写真を登録する（GitHubのこのサイトのフォルダーに保存し、Vercelが自動で公開する） */
const AUTH_ID_HASH = "79cb5c5ff565dcaf7709e0c0b81f5e10b77698f383bc310f8b6fa2ec6d36b003";
const AUTH_PW_HASH = "a017519eb6acedf430f37291686533a457f2b42921d467cea5c0a3d81f585fbf";
const REPO = "kobudodge51/torapo-site";
const BRANCH = "main";
const TOKEN_KEY = "torapo-gh-token";
const ADMIN_AUTH_KEY = "torapo-admin-auth";

const $ = s => document.querySelector(s);

async function sha256Hex(text){
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function showAdmin(){
  $("#loginBox").classList.add("hide");
  $("#adminBox").classList.remove("hide");
  refreshTokenState();
  buildList();
}

$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const ok = (await sha256Hex($("#aId").value.trim())) === AUTH_ID_HASH &&
             (await sha256Hex($("#aPw").value)) === AUTH_PW_HASH;
  if (ok){
    sessionStorage.setItem(ADMIN_AUTH_KEY, "1");
    showAdmin();
  } else {
    $("#loginErr").hidden = false;
  }
});

/* トークン */
function refreshTokenState(){
  const has = !!localStorage.getItem(TOKEN_KEY);
  $("#tokenState").textContent = has ? "（保存済み）" : "（未保存）";
  if (has) checkToken();
}
$("#tokenSave").addEventListener("click", async () => {
  const v = $("#tokenInput").value.trim();
  if (!v){ alert("トークンを入力してください。"); return; }
  localStorage.setItem(TOKEN_KEY, v);
  $("#tokenInput").value = "";
  refreshTokenState();
  await checkToken();
});

/* 保存したトークンで、写真を保存できるかを確かめる */
async function checkToken(){
  const box = $("#tokenCheck");
  box.className = "muted";
  box.textContent = "トークンを確認しています…";
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: { "Authorization": `Bearer ${localStorage.getItem(TOKEN_KEY) || ""}`, "Accept": "application/vnd.github+json" }
    });
    if (r.status === 401){
      box.className = "ng"; box.textContent = "トークンが正しくありません。作り直して、もう一度保存してください。";
    } else if (r.status === 404){
      box.className = "ng"; box.textContent = "このトークンでは「torapo-site」が見えません。Repository accessで torapo-site を選んでください。";
    } else if (!r.ok){
      box.className = "ng"; box.textContent = "確認できませんでした（" + r.status + "）。";
    } else {
      const j = await r.json();
      if (j.permissions && j.permissions.push){
        box.className = "ok"; box.textContent = "OK：写真を保存できます。";
      } else {
        box.className = "ng"; box.textContent = "読むことはできますが、保存する権限がありません。Contentsを「Read and write」にして作り直してください。";
      }
    }
  } catch(e){
    box.className = "ng"; box.textContent = "GitHubに接続できませんでした。通信環境を確かめてください。";
  }
}

/* 写真を正方形（480px・JPEG）に変換 */
function fileToJpegBase64(file){
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const S = 480;
      const c = document.createElement("canvas");
      c.width = S; c.height = S;
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
      c.getContext("2d").drawImage(img, sx, sy, side, side, 0, 0, S, S);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85).split(",")[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("画像を読み込めませんでした")); };
    img.src = url;
  });
}

/* GitHub への保存 */
async function errorText(r){
  try { const j = await r.json(); return `${r.status} ${j.message || ""}`; }
  catch(e){ return `エラー ${r.status}`; }
}
function ghFetch(path, opts = {}){
  const token = localStorage.getItem(TOKEN_KEY) || "";
  return fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
    ...opts,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json"
    }
  });
}
async function savePhoto(no, name, b64){
  const path = `photos/${no}.jpg`;
  let sha = null;
  const g = await ghFetch(`${path}?ref=${BRANCH}`);
  if (g.status === 200) sha = (await g.json()).sha;
  else if (g.status !== 404) throw new Error(await errorText(g));
  if (g.status === 401) throw new Error("トークンが正しくありません");
  const body = { message: `写真を更新: No.${no} ${name}`, content: b64, branch: BRANCH };
  if (sha) body.sha = sha;
  const p = await ghFetch(path, { method: "PUT", body: JSON.stringify(body) });
  if (!p.ok) throw new Error(await errorText(p));
}

/* 選手一覧 */
function buildList(){
  const list = $("#list");
  list.textContent = "";
  const players = (DATA.roster || []).slice().sort((a, b) => (+a.no) - (+b.no));
  players.forEach(p => {
    const no = String(p.no);
    const row = document.createElement("div");
    row.className = "row";

    const thumb = document.createElement("div");
    thumb.className = "thumb";
    const img = document.createElement("img");
    img.src = `photos/${no}.jpg?t=${Date.now()}`;
    img.alt = "";
    img.onerror = () => { img.remove(); thumb.append(document.createTextNode("写真なし")); };
    thumb.append(img);

    const info = document.createElement("div");
    info.className = "info";
    const nm = document.createElement("b");
    nm.textContent = `No.${no} ${p.name || ""}`;
    const sm = document.createElement("small");
    sm.textContent = (p.position && p.position !== "（未表示）") ? p.position : "ポジション未表示";
    info.append(nm, sm);

    const act = document.createElement("div");
    act.className = "act";
    const file = document.createElement("input");
    file.type = "file";
    file.accept = "image/*";
    const save = document.createElement("button");
    save.type = "button";
    save.textContent = "この写真を保存";
    save.disabled = true;
    const st = document.createElement("span");
    st.className = "st";

    file.addEventListener("change", () => {
      save.disabled = !file.files.length;
      st.textContent = "";
      st.className = "st";
    });
    save.addEventListener("click", async () => {
      if (!localStorage.getItem(TOKEN_KEY)){ alert("先にGitHubトークンを保存してください。"); return; }
      save.disabled = true;
      st.className = "st";
      st.textContent = "保存しています…";
      try {
        const b64 = await fileToJpegBase64(file.files[0]);
        await savePhoto(no, p.name || "", b64);
        st.className = "st ok";
        st.textContent = "保存しました。数分後に公開サイトへ反映されます。";
        img.src = `photos/${no}.jpg?t=${Date.now()}`;
        if (!img.isConnected){ thumb.textContent = ""; thumb.append(img); }
        file.value = "";
      } catch(err){
        st.className = "st ng";
        st.textContent = "保存できませんでした：" + err.message;
        save.disabled = false;
      }
    });

    act.append(file, save, st);
    row.append(thumb, info, act);
    list.append(row);
  });
}

if (sessionStorage.getItem(ADMIN_AUTH_KEY) === "1"){
  showAdmin();
} else {
  $("#loginBox").classList.remove("hide");
}
