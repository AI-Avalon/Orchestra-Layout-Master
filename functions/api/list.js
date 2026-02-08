export async function onRequestGet(context) {
  const { env } = context;

  if (!env.GH_TOKEN || !env.GH_OWNER || !env.GH_REPO) {
    return new Response(JSON.stringify({ error: "Configuration missing" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }

  const url = `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/layouts`;

  try {
    const res = await fetch(url, {
      headers: {
        "Authorization": `token ${env.GH_TOKEN}`,
        "User-Agent": "Cloudflare-Worker",
        "Accept": "application/vnd.github.v3+json"
      }
    });

    if (!res.ok) {
      // layoutsフォルダが存在しない場合は空配列を返す
      if (res.status === 404) {
        return new Response(JSON.stringify([]), {
          headers: { "Content-Type": "application/json" }
        });
      }
      throw new Error(`GitHub API error: ${res.status}`);
    }

    const files = await res.json();

    // .jsonファイルのみをフィルタして整形
    const projectList = files
      .filter(f => f.name.endsWith('.json') && f.type === 'file')
      .map(f => ({
        id: f.name.replace('.json', ''),
        name: f.name,
        sha: f.sha,
        size: f.size,
        downloadUrl: f.download_url
      }))
      .sort((a, b) => b.name.localeCompare(a.name)); // 新しい順

    return new Response(JSON.stringify(projectList), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60" // 1分キャッシュ
      }
    });
  } catch (error) {
    console.error('List API error:', error);
    return new Response(JSON.stringify({
      error: "Failed to fetch project list",
      details: error.message
    }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
