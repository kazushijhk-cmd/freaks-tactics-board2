const KV_KEY = 'freaks_womens_tactics_list';
const ADMIN_PASSCODE = 'freaks2026';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export async function onRequestGet({ env }) {
  try {
    if (!env.TACTICS_KV) {
      return jsonResponse({ error: 'TACTICS_KV binding is missing', tactics: [] }, 500);
    }
    const raw = await env.TACTICS_KV.get(KV_KEY);
    const tactics = raw ? JSON.parse(raw) : [];
    return jsonResponse({ tactics });
  } catch (err) {
    return jsonResponse({ error: err.message, tactics: [] }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.TACTICS_KV) {
      return jsonResponse({ error: 'TACTICS_KV binding is missing' }, 500);
    }

    const body = await request.json();
    const { action } = body;

    const raw = await env.TACTICS_KV.get(KV_KEY);
    let tactics = raw ? JSON.parse(raw) : [];

    if (action === 'add') {
      const { tactic } = body;
      if (!tactic || !tactic.id || !tactic.title) {
        return jsonResponse({ error: 'Invalid tactic payload' }, 400);
      }
      tactics.unshift(tactic);
      await env.TACTICS_KV.put(KV_KEY, JSON.stringify(tactics));
      return jsonResponse({ ok: true, tactics });
    }

    if (action === 'delete') {
      const { id, author, passcode } = body;
      const target = tactics.find(t => t.id === id);
      if (!target) {
        return jsonResponse({ error: 'Tactic not found' }, 404);
      }
      const isAdmin = (passcode === ADMIN_PASSCODE);
      if (!isAdmin && target.author !== author) {
        return jsonResponse({ error: 'Permission denied' }, 403);
      }
      tactics = tactics.filter(t => t.id !== id);
      await env.TACTICS_KV.put(KV_KEY, JSON.stringify(tactics));
      return jsonResponse({ ok: true, tactics });
    }

    if (action === 'merge') {
      const { tactics: incoming } = body;
      if (!Array.isArray(incoming)) {
        return jsonResponse({ error: 'Invalid tactics array' }, 400);
      }
      const existingIds = new Set(tactics.map(t => t.id));
      let addedCount = 0;
      incoming.forEach(item => {
        if (item && item.id && item.title && !existingIds.has(item.id)) {
          tactics.push(item);
          existingIds.add(item.id);
          addedCount++;
        }
      });
      await env.TACTICS_KV.put(KV_KEY, JSON.stringify(tactics));
      return jsonResponse({ ok: true, addedCount, tactics });
    }

    if (action === 'resetAll') {
      const { passcode } = body;
      if (passcode !== ADMIN_PASSCODE) {
        return jsonResponse({ error: 'Admin passcode required' }, 403);
      }
      tactics = [];
      await env.TACTICS_KV.put(KV_KEY, JSON.stringify(tactics));
      return jsonResponse({ ok: true, tactics });
    }

    return jsonResponse({ error: 'Unknown action' }, 400);
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}