export async function onRequestPost(context) {
  const { env, request } = context;
  const body = await request.json();
  const { id, name, elements, bgImage } = body;

  if (!env.GH_TOKEN || !id) return new Response(JSON.stringify({ error: "Config Error" }), { status: 500 });

  const path = `layouts/${id}.json`;
  const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/${path}`;
  const headers = { 
    "Authorization": `token ${env.GH_TOKEN}`, 
    "User-Agent": "Cloudflare-Worker",
    "Content-Type": "application/json"
  };

  // 上書き用SHA取得
  let sha = null;
  const check = await fetch(url, { headers });
  if (check.ok) sha = (await check.json()).sha;

  // 保存
  const content = btoa(unescape(encodeURIComponent(JSON.stringify({ id, name, elements, bgImage, updatedAt: new Date() }, null, 2))));
  const res = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify({ message: `Save ${id}`, content, sha })
  });

  return new Response(JSON.stringify({ success: res.ok }), { headers: { "Content-Type": "application/json" } });
}