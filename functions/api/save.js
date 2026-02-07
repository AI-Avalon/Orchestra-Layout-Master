// functions/api/save.js
export async function onRequestPost(context) {
  const { env, request } = context;
  const body = await request.json();

  const token = env.GH_TOKEN; // Cloudflareの設定画面から自動取得
  const owner = env.GH_OWNER;
  const repo = env.GH_REPO;

  const path = `layouts/${body.id}.json`;
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;

  // 既存ファイルのSHA取得（上書きに必要）
  let sha;
  const getRes = await fetch(url, { headers: { "Authorization": `token ${token}`, "User-Agent": "Cloudflare-Worker" } });
  if (getRes.ok) {
    const data = await getRes.json();
    sha = data.sha;
  }

  const content = btoa(unescape(encodeURIComponent(JSON.stringify(body, null, 2))));

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      "Authorization": `token ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "Cloudflare-Worker"
    },
    body: JSON.stringify({
      message: `Update layout: ${body.name}`,
      content,
      sha
    })
  });

  return new Response(JSON.stringify({ success: res.ok }), {
    headers: { "Content-Type": "application/json" }
  });
}