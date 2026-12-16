export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const token = String(req.headers['x-vercel-token'] || '').trim();
  if (!token) {
    res.status(400).json({ error: 'Token da Vercel ausente.' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const action = body && body.action;
  const base = 'https://api.vercel.com';
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  try {
    if (action === 'validate') {
      const r = await fetch(`${base}/v2/user`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || 'Token inválido.' });
      return res.status(200).json({ ok: true, user: data?.user?.username || data?.user?.email || null });
    }

    if (action === 'getProject') {
      const name = encodeURIComponent(String(body.name || '').trim());
      if (!name) return res.status(400).json({ error: 'Nome do projeto ausente.' });
      const r = await fetch(`${base}/v9/projects/${name}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await r.json().catch(() => ({}));
      if (r.status === 404) return res.status(200).json({ exists: false });
      if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || 'Erro ao consultar projeto.' });
      return res.status(200).json({ exists: true, project: { id: data.id, name: data.name } });
    }

    if (action === 'createProject') {
      const name = String(body.name || '').trim();
      if (!name) return res.status(400).json({ error: 'Nome do projeto ausente.' });
      const r = await fetch(`${base}/v10/projects`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name, framework: null }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || 'Erro ao criar projeto.' });
      return res.status(200).json({ project: { id: data.id, name: data.name } });
    }

    if (action === 'deploy') {
      const name = String(body.name || '').trim();
      const html = String(body.html || '');
      const projectId = String(body.projectId || '').trim();
      if (!name) return res.status(400).json({ error: 'Nome do projeto ausente.' });
      if (!html) return res.status(400).json({ error: 'HTML ausente.' });
      const payload = {
        name,
        project: projectId || name,
        target: 'production',
        files: [{ file: 'index.html', data: html }],
        projectSettings: { framework: null },
      };
      const r = await fetch(`${base}/v13/deployments?skipAutoDetectionConfirmation=1`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || 'Erro ao criar deployment.' });
      return res.status(200).json({ deployment: { id: data.id, url: data.url, readyState: data.readyState } });
    }

    if (action === 'status') {
      const id = encodeURIComponent(String(body.id || '').trim());
      if (!id) return res.status(400).json({ error: 'ID do deployment ausente.' });
      const r = await fetch(`${base}/v13/deployments/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || 'Erro ao consultar deployment.' });
      return res.status(200).json({ deployment: { id: data.id, url: data.url, readyState: data.readyState, alias: data.alias, error: data.error } });
    }

    return res.status(400).json({ error: 'Ação inválida.' });
  } catch (e) {
    return res.status(500).json({ error: e?.message || 'Falha de rede ao falar com a Vercel.' });
  }
}