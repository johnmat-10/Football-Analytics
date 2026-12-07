// Cloudflare Pages Function: /api/live
// Edge-cached (60s) 2-endpoint proxy so all concurrent viewers share 1 upstream poll/min.
const STANDINGS_URL = "https://site.api.espn.com/apis/v2/sports/soccer/ind.1/standings";
const SCOREBOARD_URL = "https://site.api.espn.com/apis/site/v2/sports/soccer/ind.1/scoreboard";

function trimStandings(entries = []) {
  return entries.map((e) => {
    const t = e.team || {};
    const st = {};
    (e.stats || []).forEach((s) => {
      const n = Number(s.value ?? s.displayValue);
      if (!Number.isNaN(n)) st[s.name] = Math.trunc(n);
    });
    return {
      id: t.id || "",
      name: t.displayName || "",
      p: st.gamesPlayed || 0,
      w: st.wins || 0,
      d: st.ties || 0,
      l: st.losses || 0,
      gf: st.pointsFor || 0,
      ga: st.pointsAgainst || 0,
      gd: st.pointDifferential || 0,
      pts: st.points || 0,
    };
  });
}

function trimEvent(ev) {
  const comp = (ev.competitions || [{}])[0];
  const comps = comp.competitors || [];
  const h = comps.find((c) => c.homeAway === "home") || {};
  const a = comps.find((c) => c.homeAway === "away") || {};
  const stType = comp.status?.type || ev.status?.type || {};
  const state = stType.state || "pre";
  const parseScore = (c) => {
    if (state === "pre" || c.score == null) return null;
    const raw = typeof c.score === "object" ? c.score.value : c.score;
    const n = Number(raw);
    return Number.isNaN(n) ? null : Math.trunc(n);
  };
  return {
    id: ev.id,
    date: ev.date || "",
    venue: comp.venue?.fullName || "ISL Venue",
    state,
    detail: stType.shortDetail || "",
    home: h.team?.displayName || "",
    away: a.team?.displayName || "",
    hScore: parseScore(h),
    aScore: parseScore(a),
  };
}

export async function onRequestGet(context) {
  const cache = caches.default;
  const cacheKey = new Request(new URL("/api/live", context.request.url).toString(), { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  try {
    const [stRes, sbRes] = await Promise.all([
      fetch(STANDINGS_URL, { headers: { "User-Agent": "ISL-Points-Matrix/2.0" } }),
      fetch(SCOREBOARD_URL, { headers: { "User-Agent": "ISL-Points-Matrix/2.0" } }),
    ]);
    const stJson = stRes.ok ? await stRes.json() : {};
    const sbJson = sbRes.ok ? await sbRes.json() : {};
    const entries = stJson?.children?.[0]?.standings?.entries || [];
    const events = (sbJson?.events || []).map(trimEvent);

    const body = JSON.stringify({
      generatedAt: new Date().toISOString(),
      standings: trimStandings(entries),
      events,
    });
    const response = new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=60, s-maxage=60",
      },
    });
    context.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (err) {
    return new Response(JSON.stringify({ error: "Live feed unavailable" }), {
      status: 502,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
}
