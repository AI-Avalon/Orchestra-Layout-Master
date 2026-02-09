export async function onRequestGet(context) {
  const { env, request } = context;
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json"
  };

  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response(JSON.stringify({ error: "No ID" }), { status: 400, headers: cors });

  if (!env.GH_TOKEN || !env.GH_OWNER || !env.GH_REPO) {
    return new Response(JSON.stringify({ error: "Config missing" }), { status: 500, headers: cors });
  }

  try {
    const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/layouts/${id}.json`;
    const res = await fetch(url, {
      headers: {
        "Authorization": `token ${env.GH_TOKEN}`,
        "User-Agent": "Cloudflare-Worker",
        "Accept": "application/vnd.github.v3+json"
      }
    });

    if (!res.ok) {
      return new Response(JSON.stringify({ error: "Not Found" }), { status: 404, headers: cors });
    }

    const json = await res.json();
    const content = JSON.parse(decodeURIComponent(escape(atob(json.content.replace(/\s/g, '')))));
    return new Response(JSON.stringify(content), { headers: cors });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: cors });
  }
}