export async function onRequestPost(context) {
  const { env, request } = context;
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json"
  };

  try {
    const body = await request.json();
    const { id, name, elements, bgImage, bgOpacity, bgColor, settings, timestamp } = body;

    if (!env.GH_TOKEN || !env.GH_OWNER || !env.GH_REPO || !id) {
      return new Response(JSON.stringify({ error: "Config or ID missing" }), { status: 500, headers: cors });
    }

    const path = `layouts/${id}.json`;
    const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/${path}`;
    const ghHeaders = {
      "Authorization": `token ${env.GH_TOKEN}`,
      "User-Agent": "Cloudflare-Worker",
      "Accept": "application/vnd.github.v3+json",
      "Content-Type": "application/json"
    };

    let sha = null;
    try {
      const check = await fetch(url, { headers: ghHeaders });
      if (check.ok) sha = (await check.json()).sha;
    } catch {}

    const data = {
      id,
      name: name || '無題',
      elements: elements || [],
      bgImage: bgImage || null,
      bgOpacity: bgOpacity ?? 0.4,
      bgColor: bgColor || '#ffffff',
      settings: settings || {},
      timestamp: timestamp || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const jsonStr = JSON.stringify(data, null, 2);
    const content = btoa(unescape(encodeURIComponent(jsonStr)));

    const res = await fetch(url, {
      method: "PUT",
      headers: ghHeaders,
      body: JSON.stringify({
        message: `Save: ${data.name} (${id.slice(0, 8)})`,
        content,
        ...(sha && { sha })
      })
    });

    if (res.ok) {
      return new Response(JSON.stringify({ success: true, id }), { headers: cors });
    } else {
      const err = await res.text();
      return new Response(JSON.stringify({ success: false, error: err }), { status: 500, headers: cors });
    }
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: cors });
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}