export async function onRequestGet(context) {
  const { env, request } = context;
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response("No ID", { status: 400 });

  const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/layouts/${id}.json`;
  const res = await fetch(url, {
    headers: { "Authorization": `token ${env.GH_TOKEN}`, "User-Agent": "Cloudflare-Worker" }
  });

  if (!res.ok) return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });

  const json = await res.json();
  const content = JSON.parse(decodeURIComponent(escape(atob(json.content))));
  return new Response(JSON.stringify(content), { headers: { "Content-Type": "application/json" } });
}