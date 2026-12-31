(function () {
    const ROLE_COLORS = [
        "#06b6d4", "#10b981", "#f59e0b", "#8b5cf6",
        "#f43f5e", "#38bdf8", "#a3e635", "#fb923c"
    ];

    const state = {
        loaded: false,
        loading: false,
        data: null,
        scope: "alltime", // 'alltime' | 'season'
        season: "2026-27",
        pool: "MID",
        club: "ALL",
        doppelMode: "scope", // 'scope' | 'allseasons'
        p1Id: null,
        p2Id: null,
        p2Override: null, // { id, season } for cross-season doppelganger comparison
        radarChart: null,
    };

    const fmtArch = (s) => (s || "").replace(/_/g, " ");

    function matchesClub(r, club) {
        if (!club || club === "ALL") return true;
        if (state.scope === "alltime") {
            return (r.teams || "").split(" / ").map((t) => t.trim()).includes(club);
        }
        return (r.team || "").trim() === club;
    }

    function getActiveRows(ignoreClub = false) {
        if (!state.data) return [];
        const base = state.scope === "alltime"
            ? state.data.alltime
            : state.data.bySeason.filter((r) => r.season === state.season);
        return ignoreClub ? base : base.filter((r) => matchesClub(r, state.club));
    }

    function getPoolRows(pool) {
        return getActiveRows().filter((r) => r.pool === pool);
    }

    function getRowById(id) {
        return getActiveRows().find((r) => r.id === id) || null;
    }

    function getMainScore(r) {
        return state.scope === "alltime" ? (r.career ?? 0) : (r.score ?? 0);
    }

    window.switchAppView = async function (view) {
        const matrixEl = document.getElementById("pointsMatrixView");
        const archEl = document.getElementById("archetypesView");
        const btnM = document.getElementById("navTabMatrix");
        const btnA = document.getElementById("navTabArchetypes");
        const hint = document.getElementById("viewHintText");
        const brandLogo = document.getElementById("activeBrandLogo");

        if (view === "archetypes") {
            matrixEl.classList.add("hidden");
            archEl.classList.remove("hidden");
            btnM.className = "px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white flex items-center gap-2 transition";
            btnA.className = "px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500 text-slate-950 flex items-center gap-2 transition";
            if (brandLogo) {
                brandLogo.src = "./logos/brand/archetypes-totalfootball.svg";
                brandLogo.alt = "Archetypes Total Football";
            }
            if (hint) hint.textContent = "7-Season Role Leaders · 1v1 Duels · Style Evolution";
            await ensureArchLoaded();
        } else {
            archEl.classList.add("hidden");
            matrixEl.classList.remove("hidden");
            btnA.className = "px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white flex items-center gap-2 transition";
            btnM.className = "px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 flex items-center gap-2 transition";
            if (brandLogo) {
                brandLogo.src = "./logos/brand/pointsmatrix-totalfootball.svg";
                brandLogo.alt = "Points Matrix Total Football";
            }
            if (hint) hint.textContent = "Live Standings · xPts · 4-Pillar Attribution";
        }
        if (window.lucide) lucide.createIcons();
    };

    window.ensureArchLoaded = ensureArchLoaded;

    async function ensureArchLoaded() {
        if (state.loaded || state.loading) return;
        state.loading = true;
        try {
            const res = await fetch("./isl_archetypes.json?v=20261231i");
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            state.data = await res.json();
            state.loaded = true;

            const ssnSel = document.getElementById("archSeasonSelect");
            ssnSel.innerHTML = state.data.meta.seasons
                .map((s) => `<option value="${s}">${s}</option>`)
                .join("");
            state.season = state.data.meta.seasons[0] || "2026-27";
            ssnSel.value = state.season;

            populateClubFilter();

            // Default classic MID duel: A. Jahouh vs Edu Bedia
            const midRows = getPoolRows("MID");
            const p1 = midRows.find((r) => r.name.includes("Jahouh")) || midRows[0];
            const p2 = midRows.find((r) => r.name.includes("Edu Bedia")) || midRows[1];
            state.p1Id = p1 ? p1.id : null;
            state.p2Id = p2 ? p2.id : null;

            renderAllArchetypes();
        } catch (err) {
            console.error("Failed to load isl_archetypes.json:", err);
            document.getElementById("archRoleLeadersGrid").innerHTML =
                `<div class="col-span-full p-6 text-center text-rose-400 text-xs">Failed to load isl_archetypes.json (${err.message}).</div>`;
        } finally {
            state.loading = false;
        }
    }

    function populateClubFilter() {
        if (!state.data) return;
        const sel = document.getElementById("archClubFilter");
        if (!sel) return;
        const rows = getActiveRows(true);
        const clubs = new Set();
        rows.forEach((r) => {
            if (state.scope === "alltime") {
                (r.teams || "").split(" / ").forEach((t) => { if (t.trim()) clubs.add(t.trim()); });
            } else if (r.team && r.team.trim()) {
                clubs.add(r.team.trim());
            }
        });
        const sorted = [...clubs].sort((a, b) => a.localeCompare(b));
        sel.innerHTML = `<option value="ALL">All Clubs (${sorted.length})</option>` +
            sorted.map((c) => `<option value="${c}">${c}</option>`).join("");
        if (!clubs.has(state.club)) state.club = "ALL";
        sel.value = state.club;
    }

    window.onArchClubChange = function () {
        const sel = document.getElementById("archClubFilter");
        state.club = sel ? sel.value : "ALL";
        ensureDefaultDuelForPool();
        renderAllArchetypes();
    };

    window.clearArchClubFilter = function () {
        state.club = "ALL";
        const sel = document.getElementById("archClubFilter");
        if (sel) sel.value = "ALL";
        ensureDefaultDuelForPool();
        renderAllArchetypes();
    };

    function updateCutoffBadge() {
        const el = document.getElementById("archCutoffText");
        if (!el) return;
        if (state.scope === "alltime") {
            el.textContent = "All-Time Legends: ≥ 1,500 career mins (297 players, 2020–27) · Single-season players < 1,500m appear in By Season";
        } else {
            const minM = state.season === "2026-27" ? 270 : 450;
            const n = getActiveRows(true).length;
            el.textContent = `${state.season} Cutoff: ≥ ${minM} mins (${n} eligible outfielders; GKs are in All-Time Legends)`;
        }
    }

    window.setArchScope = function (scope) {
        state.scope = scope;
        state.p2Override = null;
        const btnAll = document.getElementById("btnArchAlltime");
        const btnSsn = document.getElementById("btnArchSeason");
        const ssnSel = document.getElementById("archSeasonSelect");

        if (scope === "alltime") {
            btnAll.className = "px-3 py-1.5 rounded-lg text-[11px] font-bold bg-cyan-500 text-slate-950 transition";
            btnSsn.className = "px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-400 hover:text-white transition";
            ssnSel.classList.add("hidden");
        } else {
            btnSsn.className = "px-3 py-1.5 rounded-lg text-[11px] font-bold bg-cyan-500 text-slate-950 transition";
            btnAll.className = "px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-400 hover:text-white transition";
            ssnSel.classList.remove("hidden");
            if (state.pool === "GK") state.pool = "MID";
        }
        populateClubFilter();
        syncPoolPills();
        ensureDefaultDuelForPool();
        renderAllArchetypes();
    };

    window.onArchSeasonChange = function () {
        state.season = document.getElementById("archSeasonSelect").value || state.season;
        populateClubFilter();
        ensureDefaultDuelForPool();
        renderAllArchetypes();
    };

    window.setArchPool = function (pool) {
        state.pool = pool;
        state.p2Override = null;
        syncPoolPills();
        ensureDefaultDuelForPool();
        renderAllArchetypes();
    };

    function syncPoolPills() {
        document.querySelectorAll(".arch-pool-pill").forEach((el) => {
            const isGkDisabled = state.scope === "season" && el.dataset.pool === "GK";
            el.disabled = isGkDisabled;
            if (isGkDisabled) {
                el.className = "arch-pool-pill px-3.5 py-1.5 rounded-xl text-[11px] font-bold bg-white/[0.02] text-slate-600 border border-white/5 cursor-not-allowed";
            } else if (el.dataset.pool === state.pool) {
                el.className = "arch-pool-pill px-3.5 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-500 text-slate-950 transition";
            } else {
                el.className = "arch-pool-pill px-3.5 py-1.5 rounded-xl text-[11px] font-bold bg-white/[0.04] text-slate-300 hover:text-white border border-white/10 transition";
            }
        });
    }

    function ensureDefaultDuelForPool() {
        const rows = getPoolRows(state.pool);
        if (!rows.some((r) => r.id === state.p1Id)) {
            state.p1Id = rows[0] ? rows[0].id : null;
        }
        if (state.p2Id && !rows.some((r) => r.id === state.p2Id)) {
            state.p2Id = rows[1] ? rows[1].id : null;
        }
    }

    window.loadPresetDuel = function (name1, name2, pool) {
        state.pool = pool;
        if (state.scope === "season" && pool === "GK") setArchScope("alltime");
        syncPoolPills();
        const rows = getPoolRows(pool);
        const p1 = rows.find((r) => r.name.toLowerCase().includes(name1.toLowerCase())) || rows[0];
        const p2 = rows.find((r) => r.name.toLowerCase().includes(name2.toLowerCase())) || rows[1];
        state.p1Id = p1 ? p1.id : null;
        state.p2Id = p2 ? p2.id : null;
        renderAllArchetypes();
    };

    window.onArchQuickFind = function (q) {
        const box = document.getElementById("archQuickResults");
        const query = (q || "").trim().toLowerCase();
        if (!query) {
            box.classList.add("hidden");
            return;
        }
        const activeMatches = getActiveRows(true)
            .filter((r) => `${r.name} ${r.teams || r.team || ""}`.toLowerCase().includes(query))
            .slice(0, 8)
            .map((r) => ({ row: r, ssnOnly: false }));

        const seenIds = new Set(activeMatches.map((m) => m.row.id));
        const seasonFallbacks = [];
        if (state.scope === "alltime") {
            for (const r of state.data.bySeason) {
                if (seenIds.has(r.id)) continue;
                if (`${r.name} ${r.team || ""}`.toLowerCase().includes(query)) {
                    seenIds.add(r.id);
                    seasonFallbacks.push({ row: r, ssnOnly: true });
                    if (seasonFallbacks.length >= 6) break;
                }
            }
        }

        const matches = [...activeMatches, ...seasonFallbacks];
        if (!matches.length) {
            box.innerHTML = `<div class="p-3 text-xs text-slate-500">No eligible players found for "${q}" (All-Time ≥ 1,500m · Season ≥ 450m / 270m)</div>`;
            box.classList.remove("hidden");
            return;
        }

        box.innerHTML = matches.map(({ row: r, ssnOnly }) => {
            const sub = ssnOnly
                ? `${r.team} · ${r.pool} · <span class="text-amber-300">${r.season} (${r.mins}m · Season Only)</span>`
                : `${state.scope === "alltime" ? r.teams : `${r.team} (${r.season})`} · ${r.pool} · ${r.mins.toLocaleString()}m`;
            const score = ssnOnly ? (r.score ?? 0) : getMainScore(r);
            const onClick = ssnOnly
                ? `spotlightSeasonPlayer('${r.id}','${r.season}')`
                : `spotlightPlayer('${r.id}')`;
            return `
                <button onclick="${onClick}" class="w-full text-left px-3.5 py-2.5 hover:bg-white/[0.05] flex items-center justify-between gap-2 transition">
                    <div class="min-w-0">
                        <div class="text-xs font-semibold text-white truncate">${r.name}</div>
                        <div class="text-[10px] text-slate-400 truncate">${sub}</div>
                    </div>
                    <span class="font-mono-num text-[11px] font-bold text-cyan-300 shrink-0">${score.toFixed(1)}</span>
                </button>
            `;
        }).join("");
        box.classList.remove("hidden");
    };

    window.spotlightSeasonPlayer = function (id, season) {
        state.scope = "season";
        state.season = season;
        state.club = "ALL";
        const btnAll = document.getElementById("btnArchAlltime");
        const btnSsn = document.getElementById("btnArchSeason");
        const ssnSel = document.getElementById("archSeasonSelect");
        btnSsn.className = "px-3 py-1.5 rounded-lg text-[11px] font-bold bg-cyan-500 text-slate-950 transition";
        btnAll.className = "px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-400 hover:text-white transition";
        ssnSel.classList.remove("hidden");
        ssnSel.value = season;
        populateClubFilter();
        syncPoolPills();
        spotlightPlayer(id);
    };

    document.addEventListener("click", (e) => {
        const input = document.getElementById("archQuickFind");
        const box = document.getElementById("archQuickResults");
        if (input && box && !input.contains(e.target) && !box.contains(e.target)) {
            box.classList.add("hidden");
        }
        ["A", "B"].forEach((slot) => {
            const inp = document.getElementById(`archFind${slot}`);
            const res = document.getElementById(`archSlotResults${slot}`);
            if (inp && res && !inp.contains(e.target) && !res.contains(e.target)) {
                res.classList.add("hidden");
            }
        });
    });

    window.onDuelSlotSearch = function (slot, q) {
        const box = document.getElementById(`archSlotResults${slot}`);
        const query = (q || "").trim().toLowerCase();
        const poolRows = getPoolRows(state.pool);
        const allRows = getActiveRows();
        const src = query ? allRows : poolRows;
        const matches = (query
            ? src.filter((r) => `${r.name} ${r.teams || r.team || ""} ${r.pool}`.toLowerCase().includes(query))
            : src
        ).slice(0, 12);

        if (!matches.length) {
            box.innerHTML = `<div class="p-2.5 text-[11px] text-slate-500">No players found</div>`;
            box.classList.remove("hidden");
            return;
        }
        box.innerHTML = matches.map((r) => `
            <button onclick="assignToDuel('${slot}','${r.id}')" class="w-full text-left px-3 py-2 hover:bg-white/[0.06] flex items-center justify-between gap-2 transition">
                <div class="min-w-0">
                    <div class="text-[11px] font-semibold text-white truncate">${r.name}</div>
                    <div class="text-[9px] text-slate-400 truncate">${r.pool} · ${state.scope === "alltime" ? r.team : r.team}</div>
                </div>
                <span class="font-mono-num text-[10px] font-bold text-emerald-400 shrink-0">${getMainScore(r).toFixed(1)}</span>
            </button>
        `).join("");
        box.classList.remove("hidden");
    };

    window.assignToDuel = function (slot, id) {
        const row = getRowById(id);
        if (!row) return;
        ["A", "B"].forEach((s) => {
            const box = document.getElementById(`archSlotResults${s}`);
            if (box) box.classList.add("hidden");
        });
        if (row.pool !== state.pool) {
            state.pool = row.pool;
            syncPoolPills();
        }
        if (slot === "A") {
            state.p1Id = row.id;
            if (state.p2Id === row.id) state.p2Id = null;
        } else {
            state.p2Id = row.id;
            state.p2Override = null;
            if (state.p1Id === row.id) state.p1Id = null;
        }
        ensureDefaultDuelForPool();
        renderAllArchetypes();
    };

    window.clearDuelB = function () {
        state.p2Id = null;
        state.p2Override = null;
        renderAllArchetypes();
    };

    window.spotlightPlayer = function (id) {
        assignToDuel("A", id);
        document.getElementById("archQuickResults").classList.add("hidden");
        document.getElementById("archQuickFind").value = "";
    };

    function renderClubRoster() {
        const sec = document.getElementById("archClubRosterSection");
        const grid = document.getElementById("archClubRosterGrid");
        const title = document.getElementById("archClubRosterTitle");
        const sub = document.getElementById("archClubRosterSub");
        if (!sec || !grid) return;

        if (state.club === "ALL") {
            sec.classList.add("hidden");
            return;
        }
        sec.classList.remove("hidden");
        const rows = [...getActiveRows(false)].sort((a, b) => getMainScore(b) - getMainScore(a));
        const scopeTxt = state.scope === "alltime" ? "All-Time (2020–27, ≥ 1,500m)" : state.season;
        title.textContent = `${state.club} · Eligible Roster (${rows.length})`;
        sub.textContent = `${scopeTxt} · Click any player to spotlight or A/B to compare 1v1`;

        if (!rows.length) {
            grid.innerHTML = `<div class="col-span-full p-4 text-xs text-slate-500">No eligible players for ${state.club} in ${scopeTxt}.</div>`;
            return;
        }

        grid.innerHTML = rows.map((r) => `
            <div class="bg-white/[0.025] hover:bg-white/[0.04] border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-2 transition">
                <button onclick="spotlightPlayer('${r.id}')" class="flex-1 text-left min-w-0">
                    <div class="flex items-center gap-1.5">
                        <span class="font-mono-num text-[9px] px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300">${r.pool}</span>
                        <span class="font-semibold text-xs text-white truncate">${r.name}</span>
                    </div>
                    <div class="text-[10px] text-slate-400 mt-1 truncate">${fmtArch(r.primary)} · ${r.mins.toLocaleString()}m</div>
                </button>
                <div class="flex items-center gap-1.5 shrink-0">
                    <span class="font-mono-num text-sm font-bold text-emerald-400 mr-1">${getMainScore(r).toFixed(1)}</span>
                    <button onclick="assignToDuel('A','${r.id}')" class="px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30 border border-cyan-500/30">A</button>
                    <button onclick="assignToDuel('B','${r.id}')" class="px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30">B</button>
                </div>
            </div>
        `).join("");
    }

    window.setDoppelMode = function (mode) {
        state.doppelMode = mode === "allseasons" ? "allseasons" : "scope";
        const b1 = document.getElementById("btnDoppelScope");
        const b2 = document.getElementById("btnDoppelSeasons");
        if (b1) b1.textContent = state.scope === "alltime" ? "Career vs Career" : `${state.season} Only`;
        if (b2) b2.textContent = "Any Single Season";
        if (b1 && b2) {
            if (state.doppelMode === "scope") {
                b1.className = "px-3 py-1 rounded-lg text-[11px] font-bold bg-cyan-500 text-slate-950 transition";
                b2.className = "px-3 py-1 rounded-lg text-[11px] font-bold text-slate-400 hover:text-white transition";
            } else {
                b2.className = "px-3 py-1 rounded-lg text-[11px] font-bold bg-cyan-500 text-slate-950 transition";
                b1.className = "px-3 py-1 rounded-lg text-[11px] font-bold text-slate-400 hover:text-white transition";
            }
        }
        renderDoppelgangers();
    };

    function doppelMetrics(scoresA, scoresB, keys) {
        if (!keys.length) return { overall: 0, shape: 0, avgGap: 0, closestRole: "", closestDiff: 0 };
        const vecA = keys.map((k) => scoresA[k] ?? 0);
        const vecB = keys.map((k) => scoresB[k] ?? 0);
        const meanA = vecA.reduce((s, v) => s + v, 0) / vecA.length;
        const meanB = vecB.reduce((s, v) => s + v, 0) / vecB.length;
        let dot = 0, magA = 0, magB = 0, absDiff = 0;
        let bestRole = keys[0], bestDiff = Infinity;
        for (let i = 0; i < keys.length; i++) {
            const da = vecA[i] - meanA;
            const db = vecB[i] - meanB;
            dot += da * db;
            magA += da * da;
            magB += db * db;
            const diff = Math.abs(vecA[i] - vecB[i]);
            absDiff += diff;
            if (diff < bestDiff) {
                bestDiff = diff;
                bestRole = keys[i];
            }
        }
        const pearson = (magA > 0 && magB > 0) ? Math.max(0, dot / (Math.sqrt(magA) * Math.sqrt(magB))) : 0;
        const avgGap = absDiff / keys.length;
        const prox = Math.max(0, 1 - avgGap / 50);
        return {
            overall: Math.round((0.55 * pearson + 0.45 * prox) * 1000) / 10,
            shape: Math.round(pearson * 100),
            avgGap: Math.round(avgGap * 10) / 10,
            closestRole: bestRole,
            closestDiff: Math.round(bestDiff * 10) / 10,
        };
    }

    function renderDoppelgangers() {
        const grid = document.getElementById("archDoppelGrid");
        const titleEl = document.getElementById("archDoppelTitle");
        const subEl = document.getElementById("archDoppelSub");
        if (!grid || !state.data) return;

        const p1 = getRowById(state.p1Id) || getPoolRows(state.pool)[0];
        if (!p1) {
            grid.innerHTML = "";
            return;
        }
        const keys = state.data.meta.pools[p1.pool] || [];
        titleEl.textContent = `${p1.name} · Top 10 Style Doppelgängers (${p1.pool})`;

        const b1 = document.getElementById("btnDoppelScope");
        if (b1) b1.textContent = state.scope === "alltime" ? "Career vs Career" : `${state.season} Only`;

        const useAllSeasons = state.doppelMode === "allseasons" && p1.pool !== "GK";
        const poolCandidates = useAllSeasons
            ? state.data.bySeason.filter((r) => r.pool === p1.pool && r.id !== p1.id && r.name !== p1.name)
            : getActiveRows(true).filter((r) => r.pool === p1.pool && r.id !== p1.id && r.name !== p1.name);

        subEl.textContent = useAllSeasons
            ? `Searching across all 7 ISL seasons (${poolCandidates.length} ${p1.pool} campaigns) · Shape (Pearson r) + Avg Role Δ + Closest Role`
            : `Searching within ${state.scope === "alltime" ? "All-Time Legends" : state.season} (${poolCandidates.length} ${p1.pool} players) · Shape (Pearson r) + Avg Role Δ + Closest Role`;

        const rankedAll = poolCandidates
            .map((c) => ({ row: c, metrics: doppelMetrics(p1.scores, c.scores, keys) }))
            .sort((a, b) => b.metrics.overall - a.metrics.overall);

        const seenDoppel = new Set();
        const ranked = [];
        for (const item of rankedAll) {
            if (seenDoppel.has(item.row.id)) continue;
            seenDoppel.add(item.row.id);
            ranked.push(item);
            if (ranked.length >= 10) break;
        }

        if (!ranked.length) {
            grid.innerHTML = `<div class="col-span-full p-4 text-xs text-slate-500">No doppelgänger candidates available in this pool.</div>`;
            return;
        }

        grid.innerHTML = ranked.map(({ row: c, metrics: m }, i) => {
            const sim = m.overall;
            const simCls = sim >= 85
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                : sim >= 75
                    ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/35"
                    : "bg-amber-500/20 text-amber-300 border-amber-500/35";
            const scoreVal = useAllSeasons ? (c.score ?? 0) : getMainScore(c);
            const metaLine = useAllSeasons
                ? `${c.team} · ${c.season} (${c.mins}m)`
                : `${c.team} · ${c.mins.toLocaleString()}m`;
            const clickAction = useAllSeasons
                ? `compareCrossSeasonDoppel('${c.id}','${c.season}')`
                : `assignToDuel('B','${c.id}')`;

            return `
                <div class="bg-white/[0.025] hover:bg-white/[0.045] border border-white/10 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 transition">
                    <div>
                        <div class="flex items-center justify-between gap-1.5 mb-1.5">
                            <span class="font-mono-num text-[10px] font-bold text-slate-500">#${i + 1} TWIN</span>
                            <span class="font-mono-num text-[11px] font-extrabold px-2 py-0.5 rounded-full border ${simCls}">${sim.toFixed(1)}%</span>
                        </div>
                        <div class="font-display text-sm font-bold text-white truncate">${c.name}</div>
                        <div class="text-[10px] text-slate-400 truncate mt-0.5">${metaLine}</div>
                        <div class="mt-2 pt-2 border-t border-white/[0.05] space-y-1 font-mono-num text-[10px]">
                            <div class="flex items-center justify-between text-slate-300">
                                <span class="text-slate-500">Shape (r)</span>
                                <span class="text-cyan-300 font-bold">${m.shape}%</span>
                            </div>
                            <div class="flex items-center justify-between text-slate-300">
                                <span class="text-slate-500">Avg Role Δ</span>
                                <span class="text-emerald-300 font-bold">±${m.avgGap.toFixed(1)}</span>
                            </div>
                            <div class="flex items-center justify-between text-slate-300 gap-1">
                                <span class="text-slate-500 shrink-0">Closest</span>
                                <span class="text-slate-200 truncate" title="${fmtArch(m.closestRole)} (${m.closestDiff.toFixed(1)} diff)">${fmtArch(m.closestRole)}</span>
                            </div>
                        </div>
                    </div>
                    <div class="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-1.5">
                        <span class="text-[10px] text-cyan-300 truncate">${fmtArch(c.primary)} (${scoreVal.toFixed(1)})</span>
                        <button onclick="${clickAction}" class="px-2 py-0.5 rounded text-[9px] font-mono-num font-bold bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 shrink-0">VS</button>
                    </div>
                </div>
            `;
        }).join("");
    }

    window.compareCrossSeasonDoppel = function (id, season) {
        state.p2Override = { id, season };
        state.p2Id = null;
        syncDuelInputs();
        renderArchDuel();
        if (window.lucide) lucide.createIcons();
    };

    function renderAllArchetypes() {
        updateCutoffBadge();
        renderClubRoster();
        renderRoleLeadersGrid();
        syncDuelInputs();
        renderArchDuel();
        renderDoppelgangers();
        renderPoolHeatmap();
        renderStyleTimeline();
        if (window.lucide) lucide.createIcons();
    }

    // 1. Best of Each Archetype (Role Crown Cards)
    function renderRoleLeadersGrid() {
        const grid = document.getElementById("archRoleLeadersGrid");
        const pool = state.pool;
        const archs = state.data.meta.pools[pool] || [];
        const rows = getPoolRows(pool);
        const scopeLabel = state.scope === "alltime" ? "All-Time (2020–27)" : state.season;

        document.getElementById("archCrownsTitle").textContent = `Best of Each Archetype · ${pool} (${scopeLabel})`;
        document.getElementById("archPoolCountBadge").textContent = `${rows.length} ${pool} players`;

        if (!rows.length) {
            grid.innerHTML = `<div class="col-span-full p-6 text-center text-xs text-slate-500">No ${pool} records available for ${scopeLabel}.</div>`;
            return;
        }

        const colsClass = archs.length <= 3
            ? "grid grid-cols-1 md:grid-cols-3 gap-4"
            : archs.length === 4
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
                : archs.length <= 6
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
                    : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5";
        grid.className = colsClass;

        grid.innerHTML = archs.map((arch) => {
            const ranked = [...rows]
                .filter((r) => r.scores[arch] != null)
                .sort((a, b) => (b.scores[arch] ?? 0) - (a.scores[arch] ?? 0) || b.mins - a.mins)
                .slice(0, 3);

            if (!ranked.length) return "";
            const top1 = ranked[0];
            const runners = ranked.slice(1);
            const club1 = state.scope === "alltime" ? top1.team : top1.team;

            return `
                <div class="bg-white/[0.025] hover:bg-white/[0.04] border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-3 transition">
                    <div>
                        <div class="flex items-center justify-between gap-2 mb-2">
                            <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-cyan-400">${fmtArch(arch)}</span>
                            <span class="font-mono-num text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">#1</span>
                        </div>
                        <div class="flex items-center justify-between gap-2">
                            <button onclick="spotlightPlayer('${top1.id}')" class="flex-1 text-left group min-w-0">
                                <div class="flex items-baseline justify-between gap-2">
                                    <span class="font-display text-base font-bold text-white group-hover:text-cyan-300 transition truncate">${top1.name}</span>
                                    <span class="font-mono-num text-lg font-extrabold text-emerald-400">${top1.scores[arch].toFixed(1)}</span>
                                </div>
                                <div class="text-[11px] text-slate-400 truncate">${club1} · ${top1.mins.toLocaleString()}m</div>
                            </button>
                            <div class="flex items-center gap-1 shrink-0">
                                <button onclick="assignToDuel('A','${top1.id}')" title="Set as Player A" class="px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30 border border-cyan-500/30">A</button>
                                <button onclick="assignToDuel('B','${top1.id}')" title="Set as Player B" class="px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30">B</button>
                            </div>
                        </div>
                    </div>
                    <div class="pt-2.5 border-t border-white/[0.06] space-y-1.5">
                        ${runners.map((r, i) => `
                            <div class="flex items-center justify-between gap-1.5 text-[11px] text-slate-300">
                                <button onclick="spotlightPlayer('${r.id}')" class="flex-1 flex items-center justify-between hover:text-white transition min-w-0">
                                    <span class="truncate"><span class="font-mono-num text-slate-500 mr-1.5">#${i + 2}</span>${r.name}</span>
                                    <span class="font-mono-num font-bold text-slate-200 ml-2">${r.scores[arch].toFixed(1)}</span>
                                </button>
                                <button onclick="assignToDuel('B','${r.id}')" title="Compare as Player B" class="px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold bg-white/[0.05] text-amber-300 hover:bg-amber-500/20">B</button>
                            </div>
                        `).join("")}
                    </div>
                </div>
            `;
        }).join("");
    }

    function syncDuelInputs() {
        const rows = getPoolRows(state.pool);
        const p1 = rows.find((r) => r.id === state.p1Id) || rows[0];
        const p2 = state.p2Override
            ? state.data.bySeason.find((r) => r.id === state.p2Override.id && r.season === state.p2Override.season)
            : (state.p2Id ? rows.find((r) => r.id === state.p2Id && r.id !== (p1 && p1.id)) : null);
        const inpA = document.getElementById("archFindA");
        const inpB = document.getElementById("archFindB");
        const clrB = document.getElementById("btnClearDuelB");
        if (inpA) inpA.value = p1 ? p1.name : "";
        if (inpB) inpB.value = p2 ? (state.p2Override ? `${p2.name} (${p2.season})` : p2.name) : "";
        if (clrB) clrB.classList.toggle("hidden", !p2);
    }

    function cosineSimilarity(scoresA, scoresB, keys) {
        let dot = 0, nA = 0, nB = 0;
        for (const k of keys) {
            const a = scoresA[k] ?? 0;
            const b = scoresB[k] ?? 0;
            dot += a * b;
            nA += a * a;
            nB += b * b;
        }
        if (nA === 0 || nB === 0) return null;
        return Math.max(0, Math.min(100, (dot / (Math.sqrt(nA) * Math.sqrt(nB))) * 100));
    }

    // 2. Styled Polar Radar + Head-to-Head Role Edge
    function renderArchDuel() {
        const rows = getPoolRows(state.pool);
        const p1 = rows.find((r) => r.id === state.p1Id) || rows[0];
        if (!p1) return;
        state.p1Id = p1.id;

        const p2 = state.p2Override
            ? state.data.bySeason.find((r) => r.id === state.p2Override.id && r.season === state.p2Override.season)
            : (state.p2Id ? rows.find((r) => r.id === state.p2Id && r.id !== p1.id) : null);
        const archKeys = state.data.meta.pools[state.pool] || [];

        const titleEl = document.getElementById("archProfileTitle");
        const subEl = document.getElementById("archProfileSub");
        const simBadge = document.getElementById("archSimBadge");

        const p1Info = state.scope === "alltime"
            ? `${p1.name}: ${p1.teams} · ${p1.mins.toLocaleString()}m · Primary: ${fmtArch(p1.primary)} (${(p1.primaryScore ?? 0).toFixed(1)}) · Top-3 Avg: ${getMainScore(p1).toFixed(1)} · Season Avg: ${(p1.seasonAvg ?? getMainScore(p1)).toFixed(1)}`
            : `${p1.name}: ${p1.team} (${p1.season}) · ${p1.mins.toLocaleString()}m · Primary: ${fmtArch(p1.primary)} (${(p1.primaryScore ?? 0).toFixed(1)}) · Top-3 Avg: ${getMainScore(p1).toFixed(1)}`;

        if (p2) {
            const p2Tag = state.p2Override ? `${p2.name} (${p2.season})` : p2.name;
            titleEl.innerHTML = `<span class="text-cyan-300">${p1.name}</span> <span class="text-slate-500 text-sm mx-1">vs</span> <span class="text-amber-300">${p2Tag}</span>`;
            const p2Info = (state.scope === "alltime" && !state.p2Override)
                ? `${p2.name}: ${p2.teams} · ${p2.mins.toLocaleString()}m · Primary: ${fmtArch(p2.primary)} (${(p2.primaryScore ?? 0).toFixed(1)}) · Top-3 Avg: ${getMainScore(p2).toFixed(1)} · Season Avg: ${(p2.seasonAvg ?? getMainScore(p2)).toFixed(1)}`
                : `${p2.name}: ${p2.team} (${p2.season}) · ${p2.mins.toLocaleString()}m · Primary: ${fmtArch(p2.primary)} (${(p2.primaryScore ?? 0).toFixed(1)}) · Top-3 Avg: ${(p2.score ?? 0).toFixed(1)}`;
            subEl.innerHTML = `<div>${p1Info}</div><div class="text-amber-300/90 mt-0.5">${p2Info}</div>`;
            const sim = cosineSimilarity(p1.scores, p2.scores, archKeys);
            if (sim !== null) {
                simBadge.textContent = `Style Match: ${sim.toFixed(1)}%`;
                simBadge.classList.remove("hidden");
            }
        } else {
            titleEl.innerHTML = `<span class="text-cyan-300">${p1.name}</span>`;
            subEl.textContent = p1Info;
            simBadge.classList.add("hidden");
        }

        // Styled Polar Radar with radial gradient
        const ctx = document.getElementById("archRadarChart").getContext("2d");
        if (state.radarChart) state.radarChart.destroy();

        const grad1 = ctx.createRadialGradient(175, 175, 10, 175, 175, 165);
        grad1.addColorStop(0, "rgba(16, 185, 129, 0.08)");
        grad1.addColorStop(1, "rgba(6, 182, 212, 0.34)");

        const datasets = [{
            label: p1.name,
            data: archKeys.map((k) => p1.scores[k] ?? 0),
            borderColor: "#22d3ee",
            backgroundColor: grad1,
            borderWidth: 2.5,
            pointBackgroundColor: "#070b12",
            pointBorderColor: "#22d3ee",
            pointBorderWidth: 2,
            pointRadius: 4,
        }];
        if (p2) {
            datasets.push({
                label: p2.name,
                data: archKeys.map((k) => p2.scores[k] ?? 0),
                borderColor: "#f59e0b",
                backgroundColor: "rgba(245, 158, 11, 0.14)",
                borderWidth: 2.2,
                borderDash: [5, 3],
                pointBackgroundColor: "#070b12",
                pointBorderColor: "#f59e0b",
                pointBorderWidth: 2,
                pointRadius: 4,
            });
        }

        state.radarChart = new Chart(ctx, {
            type: "radar",
            data: { labels: archKeys.map(fmtArch), datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    r: {
                        min: 0,
                        max: 100,
                        ticks: { stepSize: 25, color: "#64748b", backdropColor: "rgba(7,11,18,0.7)", font: { size: 9, family: "JetBrains Mono" } },
                        grid: { color: "rgba(255,255,255,0.08)", circular: true },
                        angleLines: { color: "rgba(255,255,255,0.08)" },
                        pointLabels: { color: "#f1f5f9", font: { size: 10.5, weight: "700", family: "Space Grotesk" } },
                    },
                },
                plugins: {
                    legend: { display: Boolean(p2), position: "top", labels: { color: "#e2e8f0", boxWidth: 14, font: { size: 11, family: "Inter" } } },
                },
            },
        });

        // Head-to-Head Role Edge (Diverging Tug-of-War or Solo Role Bars)
        const edgesEl = document.getElementById("archDuelEdges");
        const sortedKeys = [...archKeys].sort((a, b) => (p1.scores[b] ?? 0) - (p1.scores[a] ?? 0));

        if (p2) {
            edgesEl.innerHTML = `
                <div class="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-wider text-slate-400 pb-1 border-b border-white/5">
                    <span class="text-cyan-300 font-bold">◀ ${p1.name}</span>
                    <span>Role Edge (1–99)</span>
                    <span class="text-amber-300 font-bold">${p2.name} ▶</span>
                </div>
            ` + sortedKeys.map((k) => {
                const v1 = p1.scores[k] ?? 0;
                const v2 = p2.scores[k] ?? 0;
                const diff = v1 - v2;
                const pct = Math.min(50, Math.abs(diff) / 60 * 50);
                const leftWin = diff >= 0;
                return `
                    <div class="space-y-1">
                        <div class="flex items-center justify-between text-[11px]">
                            <span class="font-mono-num font-bold ${leftWin ? "text-cyan-300" : "text-slate-400"}">${v1.toFixed(1)}</span>
                            <span class="text-slate-200 font-medium">${fmtArch(k)} <span class="font-mono-num text-[10px] ${leftWin ? "text-cyan-400" : "text-amber-400"}">(${leftWin ? "+" : ""}${diff.toFixed(1)})</span></span>
                            <span class="font-mono-num font-bold ${!leftWin ? "text-amber-300" : "text-slate-400"}">${v2.toFixed(1)}</span>
                        </div>
                        <div class="h-2 rounded-full bg-white/[0.05] relative overflow-hidden">
                            <div class="absolute top-0 bottom-0 left-1/2 w-px bg-white/20"></div>
                            ${leftWin
                                ? `<div class="absolute top-0 bottom-0 bg-cyan-400 rounded-l-full" style="right: 50%; width: ${pct}%"></div>`
                                : `<div class="absolute top-0 bottom-0 bg-amber-400 rounded-r-full" style="left: 50%; width: ${pct}%"></div>`
                            }
                        </div>
                    </div>
                `;
            }).join("");
        } else {
            edgesEl.innerHTML = sortedKeys.map((k) => {
                const v1 = p1.scores[k] ?? 0;
                const isPrim = k === p1.primary;
                return `
                    <div class="space-y-1">
                        <div class="flex items-center justify-between text-xs">
                            <span class="${isPrim ? "text-cyan-300 font-bold" : "text-slate-300"}">${fmtArch(k)} ${isPrim ? "★" : ""}</span>
                            <span class="font-mono-num font-bold text-white">${v1.toFixed(1)}</span>
                        </div>
                        <div class="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                            <div class="h-full rounded-full ${isPrim ? "bg-cyan-400" : "bg-emerald-400/80"}" style="width: ${Math.min(100, v1)}%"></div>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }

    // 3. Full Role DNA Matrix (All archetypes in pool at once)
    function renderPoolHeatmap() {
        const wrap = document.getElementById("archPoolHeatmap");
        const pool = state.pool;
        const archs = state.data.meta.pools[pool] || [];
        const rows = [...getPoolRows(pool)]
            .sort((a, b) => getMainScore(b) - getMainScore(a))
            .slice(0, 15);

        document.getElementById("archMatrixTitle").textContent = `Full Role DNA Matrix · ${pool} (All ${archs.length} Archetypes Side-by-Side)`;

        if (!rows.length) {
            wrap.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">No ${pool} records available.</div>`;
            return;
        }

        function tileClass(val, isPrimary) {
            let base = "bg-white/[0.04] text-slate-400";
            if (val >= 90) base = "bg-cyan-500/25 text-cyan-200 font-bold";
            else if (val >= 75) base = "bg-emerald-500/20 text-emerald-200 font-semibold";
            else if (val >= 60) base = "bg-slate-700/40 text-slate-200";
            return isPrimary ? `${base} ring-1 ring-amber-400/70` : base;
        }

        wrap.innerHTML = `
            <table class="w-full text-left border-collapse min-w-[740px]">
                <thead>
                    <tr class="border-b border-white/10 text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
                        <th class="py-2.5 pr-3">Player</th>
                        <th class="py-2.5 px-2">Primary Role</th>
                        <th class="py-2.5 px-2 text-right" title="Mean of player's Top 3 archetypes in this pool">Top-3 Avg</th>
                        ${state.scope === "alltime" ? `<th class="py-2.5 px-2 text-right">Season Avg</th>` : ""}
                        ${archs.map((a) => `<th class="py-2.5 px-1.5 text-center">${fmtArch(a)}</th>`).join("")}
                        <th class="py-2.5 pl-2 text-right">Duel</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-white/[0.04] text-xs">
                    ${rows.map((r, i) => {
                        const isA = r.id === state.p1Id;
                        const isB = r.id === state.p2Id;
                        const rowCls = isA ? "bg-cyan-500/10" : isB ? "bg-amber-500/10" : "hover:bg-white/[0.03]";
                        return `
                            <tr onclick="assignToDuel('A','${r.id}')" class="cursor-pointer transition ${rowCls}">
                                <td class="py-2 pr-3">
                                    <div class="flex items-center gap-2">
                                        <span class="font-mono-num text-[10px] text-slate-500 w-4">${i + 1}</span>
                                        <div>
                                            <div class="font-semibold ${isA ? "text-cyan-300" : isB ? "text-amber-300" : "text-white"}">${r.name}</div>
                                            <div class="text-[10px] text-slate-500">${r.team} · ${r.mins.toLocaleString()}m</div>
                                        </div>
                                    </div>
                                </td>
                                <td class="py-2 px-2 text-[11px] text-cyan-300 whitespace-nowrap">${fmtArch(r.primary)}</td>
                                <td class="py-2 px-2 text-right font-mono-num font-bold text-emerald-400">${getMainScore(r).toFixed(1)}</td>
                                ${state.scope === "alltime" ? `<td class="py-2 px-2 text-right font-mono-num text-slate-300">${(r.seasonAvg ?? getMainScore(r)).toFixed(1)}</td>` : ""}
                                ${archs.map((a) => {
                                    const v = r.scores[a] ?? 0;
                                    const isPrim = a === r.primary;
                                    return `<td class="py-1.5 px-1 text-center"><span class="inline-block w-12 py-1 rounded-lg font-mono-num text-[11px] ${tileClass(v, isPrim)}">${v.toFixed(1)}</span></td>`;
                                }).join("")}
                                <td class="py-2 pl-2 text-right whitespace-nowrap">
                                    <button onclick="event.stopPropagation(); assignToDuel('A','${r.id}')" class="px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold ${isA ? "bg-cyan-500 text-slate-950" : "bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30"}">A</button>
                                    <button onclick="event.stopPropagation(); assignToDuel('B','${r.id}')" class="px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold ${isB ? "bg-amber-500 text-slate-950" : "bg-amber-500/15 text-amber-300 hover:bg-amber-500/30"}">B</button>
                                </td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
        `;
    }

    // 4. Style Evolution Across Seasons (Ranked Role Cards + Internal Swaps + Multi-Role Breadth)
    function renderStyleTimeline() {
        const p1 = getRowById(state.p1Id) || getPoolRows(state.pool)[0];
        const wrap = document.getElementById("archStyleTimeline");
        const legendEl = document.getElementById("archStyleLegend");
        const titleEl = document.getElementById("archStyleTitle");
        const subEl = document.getElementById("archStyleSub");

        if (!p1) return;
        const recs = state.data.bySeason
            .filter((r) => r.id === p1.id)
            .sort((a, b) => a.season.localeCompare(b.season));

        titleEl.textContent = `${p1.name} · Multi-Season Role Evolution & Breadth`;

        if (!recs.length) {
            legendEl.innerHTML = "";
            subEl.textContent = "Goalkeepers & single-career entries do not have season-by-season outfield style splits.";
            wrap.innerHTML = `<div class="p-6 text-center text-xs text-slate-500 bg-white/[0.02] rounded-2xl border border-white/5">No season-by-season style evolution data for ${p1.name}.</div>`;
            return;
        }

        const poolArchs = state.data.meta.pools[recs[recs.length - 1].pool] || Object.keys(recs[0].scores || {});
        // Track up to top 5 archetypes by career peak so internal swaps & multi-role breadth are visible
        const trackedArchs = [...poolArchs]
            .sort((a, b) => Math.max(...recs.map((r) => r.scores[b] ?? 0)) - Math.max(...recs.map((r) => r.scores[a] ?? 0)))
            .slice(0, 5);

        const colorMap = {};
        trackedArchs.forEach((a, i) => { colorMap[a] = ROLE_COLORS[i % ROLE_COLORS.length]; });

        const peakSeason = recs.reduce((best, r) => ((r.score ?? 0) > (best.score ?? 0) ? r : best), recs[0]).season;
        subEl.textContent = `${recs.length} ISL season${recs.length > 1 ? "s" : ""} (${recs[0].season} → ${recs[recs.length - 1].season}) · Roles ranked #1→#5 per season to expose primary shifts, internal swaps & multi-role depth (≥75)`;

        legendEl.innerHTML = trackedArchs.map((a) => `
            <span class="inline-flex items-center gap-1.5 text-slate-300">
                <span class="w-2.5 h-2.5 rounded-sm" style="background:${colorMap[a]}"></span>
                ${fmtArch(a)}
            </span>
        `).join("");

        const colsCls = recs.length <= 2
            ? "grid grid-cols-1 md:grid-cols-2 gap-3.5"
            : recs.length === 3
                ? "grid grid-cols-1 md:grid-cols-3 gap-3.5"
                : recs.length === 4
                    ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
                    : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5";

        wrap.innerHTML = `<div class="${colsCls}">` + recs.map((r, idx) => {
            const prev = idx > 0 ? recs[idx - 1] : null;
            const rankedRoles = [...trackedArchs].sort((a, b) => (r.scores[b] ?? 0) - (r.scores[a] ?? 0));
            const prevRanked = prev ? [...trackedArchs].sort((a, b) => (prev.scores[b] ?? 0) - (prev.scores[a] ?? 0)) : null;

            const primShift = prev && prev.primary !== r.primary;
            const secSwap = prevRanked && !primShift && (prevRanked[1] !== rankedRoles[1] || prevRanked[2] !== rankedRoles[2]);
            const isPeak = r.season === peakSeason && recs.length > 1;
            const eliteCount = poolArchs.filter((a) => (r.scores[a] ?? 0) >= 75).length;

            return `
                <div class="bg-white/[0.025] border ${isPeak ? "border-emerald-500/40" : "border-white/[0.08]"} rounded-2xl p-3.5 flex flex-col justify-between gap-3">
                    <div>
                        <div class="flex items-center justify-between gap-1.5">
                            <span class="font-mono-num text-xs font-bold text-white">${r.season}</span>
                            <span class="font-mono-num text-[10px] px-2 py-0.5 rounded-full ${eliteCount >= 3 ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" : "bg-white/[0.05] text-slate-300"}">${eliteCount} Role${eliteCount === 1 ? "" : "s"} ≥75</span>
                        </div>
                        <div class="text-[11px] text-slate-400 truncate mt-0.5">${r.team} · ${r.mins.toLocaleString()}m</div>
                        <div class="flex flex-wrap items-center gap-1 mt-2">
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                                #1 ${fmtArch(r.primary)}
                            </span>
                            ${primShift ? `<span class="font-mono-num text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35">Primary Shift</span>` : ""}
                            ${secSwap ? `<span class="font-mono-num text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/35">Role Swap</span>` : ""}
                            ${isPeak ? `<span class="font-mono-num text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">Peak</span>` : ""}
                        </div>
                    </div>

                    <div class="space-y-2 pt-2 border-t border-white/[0.06]">
                        ${rankedRoles.map((a, rankIdx) => {
                            const val = r.scores[a] ?? 0;
                            const prevVal = prev ? (prev.scores[a] ?? null) : null;
                            const diff = prevVal !== null ? val - prevVal : null;
                            const diffTxt = diff === null ? "" : (diff >= 0 ? `<span class="text-emerald-400">+${diff.toFixed(1)}</span>` : `<span class="text-rose-400">${diff.toFixed(1)}</span>`);
                            return `
                                <div class="space-y-0.5">
                                    <div class="flex items-center justify-between text-[10px] gap-1">
                                        <span class="text-slate-200 truncate"><span class="font-mono-num text-slate-500 mr-1">#${rankIdx + 1}</span>${fmtArch(a)}</span>
                                        <span class="font-mono-num font-bold text-white shrink-0">${val.toFixed(1)} ${diffTxt}</span>
                                    </div>
                                    <div class="h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                                        <div class="h-full rounded-full" style="width:${Math.min(100, val)}%; background:${colorMap[a]}"></div>
                                    </div>
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>
            `;
        }).join("") + `</div>`;
    }
})();
