export async function onRequestGet(context) {
  const { env } = context;
  const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/layouts`;
  const res = await fetch(url, {
    headers: { "Authorization": `token ${env.GH_TOKEN}`, "User-Agent": "Cloudflare" }
  });
  const files = res.ok ? await res.json() : [];
  return new Response(JSON.stringify(files.filter(f => f.name.endsWith('.json'))), {
    headers: { "Content-Type": "application/json" }
  });
}