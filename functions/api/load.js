export async function onRequestGet(context) {
  const { env, request } = context;
  const urlParams = new URL(request.url).searchParams;
  const id = urlParams.get('id');

  if (!id) return new Response(JSON.stringify({ error: "No ID provided" }), { status: 400 });

  const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/layouts/${id}.json`;
  const res = await fetch(url, {
    headers: { 
      "Authorization": `token ${env.GH_TOKEN}`, 
      "User-Agent": "Cloudflare-Worker" 
    }
  });

  if (!res.ok) return new Response(JSON.stringify({ error: "File not found" }), { status: 404 });

  const json = await res.json();
  try {
    // Base64デコード
    const content = JSON.parse(decodeURIComponent(escape(atob(json.content))));
    return new Response(JSON.stringify(content), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Corrupted file" }), { status: 500 });
  }
}