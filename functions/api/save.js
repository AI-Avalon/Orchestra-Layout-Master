export async function onRequestPost(context) {
  const { env, request } = context;
  
  if (!env.GH_TOKEN) return new Response(JSON.stringify({ error: "GH_TOKEN Missing" }), { status: 500 });

  const body = await request.json();
  const { id, name, elements, bgImage } = body;
  
  if (!id) return new Response(JSON.stringify({ error: "ID Missing" }), { status: 400 });

  const path = `layouts/${id}.json`;
  const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/${path}`;
  const headers = { 
    "Authorization": `token ${env.GH_TOKEN}`, 
    "User-Agent": "Cloudflare-Worker",
    "Content-Type": "application/json"
  };

  // 上書き用のSHA取得
  let sha = null;
  const check = await fetch(url, { headers });
  if (check.ok) {
    sha = (await check.json()).sha;
  }

  // データ作成
  const saveData = { id, name, elements, bgImage, savedAt: new Date().toISOString() };
  // Base64エンコード (UTF-8対応)
  const content = btoa(unescape(encodeURIComponent(JSON.stringify(saveData, null, 2))));

  const putBody = {
    message: `Update ${name} (${id})`,
    content: content,
    sha: sha // 新規ならnull (undefined) でOK
  };

  const res = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify(putBody)
  });

  if (!res.ok) {
    return new Response(JSON.stringify({ error: await res.text() }), { status: res.status });
  }

  return new Response(JSON.stringify({ success: true, id }), { headers: { "Content-Type": "application/json" } });
}