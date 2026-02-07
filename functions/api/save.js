export async function onRequestPost(context) {
  const { env, request } = context;
  const body = await request.json();
  const path = `layouts/${body.id}.json`;
  const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/${path}`;

  let sha;
  const getRes = await fetch(url, { headers: { "Authorization": `token ${env.GH_TOKEN}`, "User-Agent": "Cloudflare" }});
  if (getRes.ok) sha = (await getRes.json()).sha;

  const content = btoa(unescape(encodeURIComponent(JSON.stringify(body, null, 2))));
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Authorization": `token ${env.GH_TOKEN}`, "Content-Type": "application/json", "User-Agent": "Cloudflare" },
    body: JSON.stringify({ message: `Update ${body.id}`, content, sha })
  });
  return new Response(JSON.stringify({ success: res.ok }), { headers: { "Content-Type": "application/json" }});
}