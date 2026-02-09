const cors = {
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json"
};

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}

export async function onRequestDelete(context) {
  const { env, request } = context;

  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response(JSON.stringify({ error: "No ID" }), { status: 400, headers: cors });

  if (!env.GH_TOKEN || !env.GH_OWNER || !env.GH_REPO) {
    return new Response(JSON.stringify({ error: "Config missing" }), { status: 500, headers: cors });
  }

  const ghHeaders = {
    "Authorization": `token ${env.GH_TOKEN}`,
    "User-Agent": "Cloudflare-Worker",
    "Accept": "application/vnd.github.v3+json",
    "Content-Type": "application/json"
  };

  try {
    // まずSHAを取得
    const getUrl = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/layouts/${id}.json`;
    const getRes = await fetch(getUrl, { headers: ghHeaders });

    if (!getRes.ok) {
      return new Response(JSON.stringify({ error: "Not Found" }), { status: 404, headers: cors });
    }

    const fileData = await getRes.json();

    // ファイルを削除
    const delRes = await fetch(getUrl, {
      method: 'DELETE',
      headers: ghHeaders,
      body: JSON.stringify({
        message: `Delete project: ${id}`,
        sha: fileData.sha
      })
    });

    if (!delRes.ok) {
      const errText = await delRes.text();
      throw new Error(`GitHub API error: ${delRes.status} - ${errText}`);
    }

    return new Response(JSON.stringify({ ok: true, message: "Deleted" }), { headers: cors });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: cors });
  }
}
