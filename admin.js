/* 管理画面：選手の写真をこのサイトに保存する（/api/photos を使用） */
const AUTH_ID_HASH = "79cb5c5ff565dcaf7709e0c0b81f5e10b77698f383bc310f8b6fa2ec6d36b003";
const AUTH_PW_HASH = "a017519eb6acedf430f37291686533a457f2b42921d467cea5c0a3d81f585fbf";
const CREDS_KEY = "torapo-admin-creds";

const $ = s => document.querySelector(s);

async function sha256Hex(text){
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function creds(){
  try { return JSON.parse(sessionStorage.getItem(CREDS_KEY) || "null"); } catch(e){ return null; }
}

function showAdmin(){
  $("#loginBox").classList.add("hide");
  $("#adminBox").classList.remove("hide");
  buildList();
}

$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const id = $("#aId").value.trim(), pw = $("#aPw").value;
  const ok = (await sha256Hex(id)) === AUTH_ID_HASH && (await sha256Hex(pw)) === AUTH_PW_HASH;
  if (ok){
    sessionStorage.setItem(CREDS_KEY, JSON.stringify({ id, pw }));
    showAdmin();
  } else {
    $("#loginErr").hidden = false;
  }
});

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

async function uploadPhoto(no, b64){
  const c = creds();
  if (!c){ throw new Error("ログインし直してください"); }
  const r = await fetch("/api/photos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: c.id, pw: c.pw, no, data: b64 })
  });
  let j = {};
  try { j = await r.json(); } catch(e){}
  if (!r.ok) throw new Error(j.error || ("エラー " + r.status));
  return j;
}

async function loadCurrent(){
  try {
    const r = await fetch("/api/photos", { cache: "no-store" });
    if (!r.ok) return {};
    return (await r.json()).photos || {};
  } catch(e){ return {}; }
}

/* 選手一覧 */
async function buildList(){
  const list = $("#list");
  list.textContent = "";
  const current = await loadCurrent();
  const players = (DATA.roster || []).slice().sort((a, b) => (+a.no) - (+b.no));
  players.forEach(p => {
    const no = String(p.no);
    const row = document.createElement("div");
    row.className = "row";

    const thumb = document.createElement("div");
    thumb.className = "thumb";
    const setThumb = (ph) => {
      thumb.textContent = "";
      if (!ph){ thumb.textContent = "写真なし"; return; }
      const img = document.createElement("img");
      img.src = ph.url + "?t=" + ph.t;
      img.alt = "";
      img.onerror = () => { thumb.textContent = "写真なし"; };
      thumb.append(img);
    };
    setThumb(current[no]);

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
      save.disabled = true;
      st.className = "st";
      st.textContent = "保存しています…";
      try {
        const b64 = await fileToJpegBase64(file.files[0]);
        await uploadPhoto(no, b64);
        st.className = "st ok";
        st.textContent = "保存しました。公開ページに反映されています。";
        file.value = "";
        setTimeout(() => buildList(), 300);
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

if (creds()){
  showAdmin();
} else {
  $("#loginBox").classList.remove("hide");
}
