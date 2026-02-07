const GH_API = "https://api.github.com/repos";

export const saveProject = async (config, projectData) => {
  const { token, owner, repo } = config;
  const path = `layouts/${projectData.id}.json`;
  
  // JSONをBase64エンコード (日本語対応)
  const content = btoa(unescape(encodeURIComponent(JSON.stringify(projectData, null, 2))));

  // 既存ファイルのSHA取得（上書き用）
  let sha = null;
  try {
    const check = await fetch(`${GH_API}/${owner}/${repo}/contents/${path}`, {
      headers: { Authorization: `token ${token}` }
    });
    if (check.ok) sha = (await check.json()).sha;
  } catch (e) {}

  const res = await fetch(`${GH_API}/${owner}/${repo}/contents/${path}`, {
    method: "PUT",
    headers: {
      Authorization: `token ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: `Update: ${projectData.name}`,
      content,
      sha
    })
  });
  return res.ok;
};

export const fetchProjects = async (config) => {
  const { token, owner, repo } = config;
  try {
    const res = await fetch(`${GH_API}/${owner}/${repo}/contents/layouts`, {
      headers: { Authorization: `token ${token}` }
    });
    if (!res.ok) throw new Error("Fetch failed");
    const files = await res.json();
    return files.filter(f => f.name.endsWith('.json'));
  } catch (e) {
    return [];
  }
};

export const loadProjectContent = async (config, filename) => {
  const { token, owner, repo } = config;
  const res = await fetch(`${GH_API}/${owner}/${repo}/contents/layouts/${filename}`, {
    headers: { Authorization: `token ${token}` }
  });
  const data = await res.json();
  return JSON.parse(decodeURIComponent(escape(atob(data.content))));
};