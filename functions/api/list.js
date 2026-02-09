const cors = {
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
  "Cache-Control": "public, max-age=30"
};

export async function onRequestOptions() {
  return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
}

export async function onRequestGet(context) {
  const { env } = context;

  if (!env.GH_TOKEN || !env.GH_OWNER || !env.GH_REPO) {
    return new Response(JSON.stringify({ error: "Configuration missing" }), { status: 500, headers: cors });
  }

  const ghHeaders = {
    "Authorization": `token ${env.GH_TOKEN}`,
    "User-Agent": "Cloudflare-Worker",
    "Accept": "application/vnd.github.v3+json"
  };

  try {
    const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/layouts`;
    const res = await fetch(url, { headers: ghHeaders });

    if (!res.ok) {
      if (res.status === 404) return new Response(JSON.stringify([]), { headers: cors });
      throw new Error(`GitHub API error: ${res.status}`);
    }

    const files = await res.json();
    const jsonFiles = files.filter(f => f.name.endsWith('.json') && f.type === 'file');

    // 各ファイルのメタデータを取得 (name, timestamp)
    const projectList = await Promise.all(
      jsonFiles.map(async (f) => {
        const id = f.name.replace('.json', '');
        let name = id, timestamp = null, itemCount = 0;
        try {
          const r = await fetch(f.download_url, { headers: { "User-Agent": "Cloudflare-Worker" } });
          if (r.ok) {
            const data = await r.json();
            name = data.name || id;
            timestamp = data.timestamp || data.updatedAt || null;
            itemCount = (data.elements || []).length;
          }
        } catch {}
        return { id, name, timestamp, itemCount, size: f.size };
      })
    );

    projectList.sort((a, b) => {
      if (a.timestamp && b.timestamp) return new Date(b.timestamp) - new Date(a.timestamp);
      return (b.timestamp ? 1 : 0) - (a.timestamp ? 1 : 0);
    });

    return new Response(JSON.stringify(projectList), { headers: cors });
  } catch (error) {
    console.error('List API error:', error);
    return new Response(JSON.stringify({ error: "Failed to fetch project list", details: error.message }), { status: 500, headers: cors });
  }
}
