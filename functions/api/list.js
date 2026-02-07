export async function onRequestGet(context) {
  const { env } = context;

  // 設定漏れチェック
  if (!env.GH_TOKEN || !env.GH_OWNER || !env.GH_REPO) {
    return new Response(JSON.stringify({ error: "Cloudflareの環境変数が設定されていません (GH_TOKEN, etc)" }), { status: 500 });
  }

  const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/layouts`;
  
  const res = await fetch(url, {
    headers: { 
      "Authorization": `token ${env.GH_TOKEN}`, 
      "User-Agent": "Cloudflare-Worker" 
    }
  });

  if (!res.ok) {
    const errText = await res.text();
    return new Response(JSON.stringify({ error: `GitHub Error: ${res.status}`, details: errText }), { status: res.status });
  }

  const files = await res.json();
  // .jsonファイルだけを返す
  const jsonFiles = Array.isArray(files) ? files.filter(f => f.name.endsWith('.json')) : [];
  
  return new Response(JSON.stringify(jsonFiles), {
    headers: { "Content-Type": "application/json" }
  });
}