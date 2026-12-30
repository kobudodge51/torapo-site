/* 選手写真の保存・読み込み（Vercel Blob を使用）
   GET  /api/photos  … 登録済みの写真の一覧を返す（誰でも読める）
   POST /api/photos  … 写真を保存する（ID・パスワードが必要） */
import { put, list } from "@vercel/blob";

const ID = process.env.ADMIN_ID || "";
const PW = process.env.ADMIN_PASSWORD || "";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    try {
      const out = {};
      let cursor;
      do {
        const r = await list({ prefix: "photos/", cursor });
        r.blobs.forEach(b => {
          const m = b.pathname.match(/^photos\/(\d+)\.jpg$/);
          if (m) out[m[1]] = { url: b.url, t: new Date(b.uploadedAt).getTime() };
        });
        cursor = r.hasMore ? r.cursor : undefined;
      } while (cursor);
      return res.status(200).json({ photos: out });
    } catch (e) {
      return res.status(500).json({ error: "読み込みに失敗しました" });
    }
  }

  if (req.method === "POST") {
    const body = req.body || {};
    if (!ID || !PW || body.id !== ID || body.pw !== PW) {
      return res.status(401).json({ error: "IDかパスワードが違います" });
    }
    const no = String(body.no || "");
    if (!/^\d{1,3}$/.test(no) || typeof body.data !== "string") {
      return res.status(400).json({ error: "写真の内容が正しくありません" });
    }
    const buf = Buffer.from(body.data, "base64");
    if (buf.length > 3 * 1024 * 1024) {
      return res.status(413).json({ error: "写真が大きすぎます" });
    }
    try {
      const b = await put(`photos/${no}.jpg`, buf, {
        access: "public",
        contentType: "image/jpeg",
        addRandomSuffix: false,
        allowOverwrite: true
      });
      return res.status(200).json({ ok: true, url: b.url });
    } catch (e) {
      return res.status(500).json({ error: "保存に失敗しました" });
    }
  }

  return res.status(405).json({ error: "許可されていない操作です" });
}
