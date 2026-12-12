// Stores one JSON document per sync code in Netlify Blobs.
// New sync codes can only be created with the invitation code in the INVITE_CODE environment variable.
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

const CODE_RE = /^[a-z0-9]{16,40}$/;
const MAX_BYTES = 5_000_000;

const json = (body, status = 200) => new Response(body, {
  status,
  headers: { "content-type": "application/json", "cache-control": "no-store" },
});

const sha = s => createHash("sha256").update(s).digest();

function validInvite(header) {
  const expected = process.env.INVITE_CODE;
  if (!expected || !header) return false;
  let given;
  try { given = decodeURIComponent(header); } catch (_) { return false; }
  return timingSafeEqual(sha(given), sha(expected));
}

export default async req => {
  const code = new URL(req.url).searchParams.get("kod") || "";
  if (!CODE_RE.test(code)) return json('{"error":"ogiltig kod"}', 400);
  const store = getStore("bildstod");

  if (req.method === "GET") {
    const data = await store.get(code, { type: "text" });
    return json(data ?? "null");
  }

  if (req.method === "PUT") {
    const exists = (await store.getMetadata(code)) !== null;
    if (!exists && !validInvite(req.headers.get("x-inbjudan"))) return json('{"error":"inbjudningskod krävs"}', 403);
    const body = await req.text();
    if (body.length > MAX_BYTES) return json('{"error":"för stort"}', 413);
    try {
      const parsed = JSON.parse(body);
      if (!parsed || !Array.isArray(parsed.cats) || !Array.isArray(parsed.boards)) throw new Error();
    } catch (_) {
      return json('{"error":"ogiltig data"}', 400);
    }
    await store.set(code, body);
    return new Response(null, { status: 204 });
  }

  return json('{"error":"metod saknas"}', 405);
};

export const config = { path: "/api/sync" };
