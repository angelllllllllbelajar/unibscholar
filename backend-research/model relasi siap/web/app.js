"use strict";
const $ = id => document.getElementById(id);
const canvas = $("network"), ctx = canvas.getContext("2d");
const brandLogo = $("brandLogo");
const parentOrigin = document.referrer ? new URL(document.referrer).origin : "";
if (parentOrigin.startsWith("http://") || parentOrigin.startsWith("https://")) {
  brandLogo.src = new URL("/logo-unib.png", parentOrigin).href;
} else brandLogo.src = "/logo-unib.png";
let catalog, facultyCatalog, graph, researcherMappings = {}, profileMapping = null;
let profileNetworkId = null;
let defaultDatasetLabel = "", defaultDatasetNote = "";
let nodes = [], edges = [], selected, view = {x: 0, y: 0, scale: 1};
let width = 800, height = 620, active = null, hover = null, requestId = 0, detailId = 0;
let pathEdges = new Set(), pathNodeIds = new Set();
const idKey = (a, b) => [a, b].sort().join("\u0000");
const filters = () => {
  const p = new URLSearchParams({level: $("level").value, min_weight: $("minWeight").value,
                               evidence_scope: $("evidenceScope").value});
  for (const [id, key] of [["yearFrom", "year_from"], ["yearTo", "year_to"], ["kind", "kind"], ["topic", "topic"], ["sdg", "sdg"]]) {
    if ($(id).value) p.set(key, $(id).value);
  }
  return p;
};
async function api(route, params = new URLSearchParams()) {
  const response = await fetch(`/api/${route}?${params}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}
async function facultyCatalogApi(params = new URLSearchParams()) {
  const response = await fetch(`http://localhost:3000/api/faculty-network/catalog?${params}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}
async function researcherNetworkApi(researcherId, params = new URLSearchParams()) {
  const response = await fetch(
    `http://localhost:3000/researchers/${encodeURIComponent(researcherId)}/collaboration-network?${params}`
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}
async function researcherNetworkEvidenceApi(researcherId, coauthor) {
  const params = new URLSearchParams(
    coauthor?.external_key
      ? {external_key: coauthor.external_key}
      : {coauthor_id: coauthor?.portal_researcher_id || ""}
  );
  const response = await fetch(
    `http://localhost:3000/researchers/${encodeURIComponent(researcherId)}/collaboration-network/evidence?${params}`
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}
function buildResearcherFacultyGraph() {
  const researcher = facultyCatalog?.researcher;
  if (!researcher) throw new Error("Data profil peneliti untuk relasi fakultas tidak tersedia.");
  const researcherId = `researcher:${researcher.researcher_id}`;
  const nodes = [{
    id: researcherId,
    label: researcher.name,
    type: "researcher",
    is_focal: true,
    degree: researcher.faculty_id ? 1 : 0,
    strength: researcher.faculty_id ? 1 : 0,
    work_count: 0,
    department: researcher.department,
    component: 1,
  }];
  const edges = [];
  if (researcher.faculty_id && researcher.faculty_name) {
    nodes.push({
      id: researcher.faculty_id,
      label: researcher.faculty_name,
      type: "faculty",
      is_focal: false,
      degree: 1,
      strength: 1,
      work_count: 0,
      component: 1,
    });
    edges.push({
      source: researcherId,
      target: researcher.faculty_id,
      weight: 1,
      distance: 1,
      work_ids: [],
      is_focal: true,
      department: researcher.department,
      relation_type: "current_program",
    });
  }
  return {
    level: "researcher_faculty",
    focal_id: researcherId,
    nodes,
    edges,
    displayed_nodes: nodes.length,
    displayed_edges: edges.length,
    eligible_nodes: nodes.length,
    truncated: false,
    stats: {nodes: nodes.length, edges: edges.length, components: 1, density: edges.length ? 1 : 0},
    metadata: {
      researcher_id: researcher.researcher_id,
      researcher_name: researcher.name,
      department: researcher.department,
      faculty_id: researcher.faculty_id,
      faculty_name: researcher.faculty_name,
      mapping_status: researcher.faculty_id ? "mapped" : "unmapped",
      faculty_source: facultyCatalog.source_url,
    },
  };
}
function syncLevelFilters() {
  const researcherFacultyMode = $("level").value === "researcher_faculty";
  const portalProfileMode = Boolean(profileNetworkId && $("level").value === "author");
  const externalScope = portalProfileMode && $("scope")?.value === "external";
  const restrictedNetworkMode = researcherFacultyMode || portalProfileMode;
  for (const id of ["kind", "topic", "sdg", "evidenceScope"]) {
    const control = $(id);
    control.closest("label").hidden = true;
    control.disabled = researcherFacultyMode;
  }
  if ($("scope")) {
    $("scope").closest("label").hidden = !portalProfileMode;
    $("scope").disabled = !portalProfileMode;
  }
  $("focal").closest("label").hidden = true;
  $("depth").closest("label").hidden = true;
  $("depth").disabled = restrictedNetworkMode;
  $("yearFrom").closest("label").hidden = true;
  $("yearTo").closest("label").hidden = true;
  $("advanced").hidden = true;
  $("filters").hidden = true;
  $("search").hidden = researcherFacultyMode;
  if (researcherFacultyMode) $("search").value = "";
  $("pathPanel").hidden = restrictedNetworkMode;
  $("legendFocal").textContent = researcherFacultyMode ? "Dosen pada profil" : "Pusat jejaring";
  $("legendNeighbor").textContent = researcherFacultyMode ? "Fakultas" :
    externalScope ? "Dosen luar UNIB" : "Dosen UNIB";
  $("legendEdge").textContent = researcherFacultyMode ? "Program studi pada profil" : "Ketebalan = karya bersama";
  $("graphHelp").textContent = researcherFacultyMode ?
    "Relasi menunjukkan pemetaan program studi profil ke fakultas." :
    portalProfileMode ?
      externalScope ?
        "Graf menampilkan kolaborator eksternal (di luar UNIB) dari publikasi profil; klik garis untuk melihat bukti." :
        "Graf menampilkan kolaborator internal (sesama dosen UNIB) dari publikasi profil; klik garis untuk melihat bukti." :
      "Geser simpul untuk mengatur posisi · Gulir untuk zoom · Klik garis untuk bukti karya";
  canvas.textContent = researcherFacultyMode ?
    "Relasi dosen pada profil dengan fakultas berdasarkan program studi." :
    portalProfileMode ?
      "Graf kolaborasi dari publikasi profil." :
      "Gunakan daftar kolaborator untuk menelusuri jejaring.";
  canvas.setAttribute("aria-label", researcherFacultyMode ?
    "Graf hubungan dosen pada profil yang dibuka dengan fakultas berdasarkan program studi." :
    portalProfileMode ?
      "Graf kolaborasi yang menampilkan kolaborator langsung dari publikasi profil." :
      "Graf kolaborasi interaktif. Pilih peneliti dan relasi melalui daftar di samping.");
}
function error(message = "") { $("error").textContent = message; $("error").hidden = !message; }
function showUnmappedProfile(researcherId, mode = "portal") {
  const params = new URLSearchParams(location.search);
  const name = params.get("researcher_name");
  const sintaId = params.get("sinta_id");
  const profileName = name ? `${name}${sintaId ? ` (SINTA ID ${sintaId})` : ""}` : `peneliti ${researcherId}`;
  $("mappingNoticeText").textContent =
    `Belum ditemukan pasangan author ID model yang cocok secara unik untuk ${profileName}.`;
  $("mappingNoticeTitle").textContent = mode === "faculty" ?
    "Jejaring antar-peneliti belum tersedia untuk profil ini" :
    "Jejaring model belum tersedia untuk profil ini";
  $("mappingNoticeDetail").textContent = mode === "faculty" ?
    "Tampilan di bawah menunjukkan hubungan dosen–fakultas berdasarkan program studi yang tercatat, bukan kolaborasi riset." :
    "Jejaring antar-peneliti di bawah dibentuk dari publikasi profil dan kecocokan alias byline yang unik. Relasi tetap kandidat; nama byline ambigu atau tidak cocok tidak dipetakan.";
  $("profileUnmapped").hidden = false;
  if (mode === "none") {
    $("mainToolbar").hidden = true;
    $("filters").hidden = true;
    $("graphLayout").hidden = true;
  }
}
function option(select, value, text) { const o = document.createElement("option"); o.value = value; o.textContent = text; select.append(o); }
function populatePeople() {
  const level = $("level").value;
  if (level === "researcher_faculty") {
    const researcher = facultyCatalog?.researcher;
    $("focal").replaceChildren(); $("target").replaceChildren();
    if (researcher) option($("focal"), `researcher:${researcher.researcher_id}`, researcher.name);
    return;
  }
  if (profileNetworkId && level === "author") {
    const name = new URLSearchParams(location.search).get("researcher_name") ||
      `Peneliti ${profileNetworkId}`;
    $("focal").replaceChildren(); $("target").replaceChildren();
    option($("focal"), `portal-researcher:${profileNetworkId}`, name);
    return;
  }
  const institution = level === "institution";
  const list = institution ? catalog.institutions : catalog.authors;
  $("focal").replaceChildren(); $("target").replaceChildren();
  for (const item of list) {
    const id = item[institution ? "institution_id" : "author_id"];
    const mapping = Object.values(researcherMappings).find(link => link.author_id === id);
    const name = mapping?.display_name || item.name;
    option($("focal"), id, name); option($("target"), id, name);
  }
  if (list.length > 1) $("target").selectedIndex = 1;
  const requestedFocalId = new URLSearchParams(location.search).get("focal_id") ||
    profileMapping?.author_id;
  const requestedFocalExists = list.some((item) =>
    item[institution ? "institution_id" : "author_id"] === requestedFocalId
  );
  if (requestedFocalExists) $("focal").value = requestedFocalId;
  else if (!institution && catalog.metadata?.default_focal_id) $("focal").value = catalog.metadata.default_focal_id;
  else if (institution && catalog.metadata?.default_institution_id) $("focal").value = catalog.metadata.default_institution_id;
}
async function loadNetwork() {
  const sequence = ++requestId;
  ++detailId;
  error();
  $("evidence").hidden = true;
  $("pathResult").textContent = "";
  $("summary").textContent = "Memuat jejaring…";
  pathEdges.clear(); pathNodeIds.clear();
  const p = filters(); p.set("focal_id", $("focal").value); p.set("depth", $("depth").value); p.set("max_nodes", $("maxNodes").value);
  try {
    let data;
    if ($("level").value === "researcher_faculty") {
      data = buildResearcherFacultyGraph();
    } else if (profileNetworkId) {
      const liveParams = new URLSearchParams({
        min_weight: $("minWeight").value,
        max_nodes: $("maxNodes").value,
        scope: $("scope")?.value === "external" ? "external" : "internal"
      });
      data = await researcherNetworkApi(profileNetworkId, liveParams);
    } else {
      data = await api("network", p);
    }
    if (sequence !== requestId) return;
    graph = data;
    nodes = graph.nodes.map(n => ({...n, x: 0, y: 0}));
    const byId = new Map(nodes.map(n => [n.id, n]));
    edges = graph.edges.map(e => ({...e, a: byId.get(e.source), b: byId.get(e.target)}));
    const focal = byId.get(graph.focal_id);
    if (profileMapping && focal?.id === profileMapping.author_id) {
      focal.label = profileMapping.display_name;
      focal.department = profileMapping.department || focal.department;
      focal.sinta_id = profileMapping.sinta_id;
    }
    $("focusName").textContent = focal.label;
    if (graph.level === "researcher_faculty") {
      $("summary").textContent = graph.metadata.mapping_status === "mapped" ?
        `${graph.metadata.researcher_name} → ${graph.metadata.faculty_name} · ${graph.metadata.department}` :
        `${graph.metadata.researcher_name} · Fakultas belum terpetakan`;
    } else {
      $("summary").textContent = `${graph.displayed_nodes} simpul · ${graph.displayed_edges} relasi` +
        (graph.truncated ? ` · dibatasi dari ${graph.eligible_nodes} simpul` : "") +
        (graph.filters.evidence_scope === "verified" && !graph.displayed_edges ? " · Belum ada relasi terverifikasi sesuai filter" : "");
    }
    if (graph.level === "researcher_faculty") {
      $("dataset").textContent = graph.metadata.mapping_status === "mapped" ?
        "DOSEN ↔ FAKULTAS · PEMETAAN PROGRAM STUDI" : "FAKULTAS PROFIL BELUM TERPETAKAN";
      $("note").textContent = graph.metadata.mapping_status === "mapped" ?
        `Relasi dosen–fakultas diturunkan dari program studi ${graph.metadata.department} yang tercatat pada profil saat ini; ini bukan verifikasi afiliasi historis. Sumber pemetaan: daftar program studi resmi UNIB.` :
        "Program studi profil ini belum dapat dipetakan ke fakultas; tidak ada fakultas yang ditebak. Data profil perlu dilengkapi agar relasi dapat ditampilkan.";
    } else if (graph.metadata?.source === "portal_publication_byline_aliases") {
      const isExternalScope = graph.metadata?.scope === "external";
      $("dataset").textContent = isExternalScope ?
        (graph.displayed_edges ? "EKSTERNAL · DOSEN LUAR UNIB" : "PUBLIKASI PROFIL · BELUM ADA KOLABORATOR EKSTERNAL") :
        (graph.displayed_edges ? "INTERNAL · DOSEN UNIB" : "PUBLIKASI PROFIL · BELUM ADA KOLABORATOR INTERNAL");
      $("note").textContent = isExternalScope ?
        (graph.displayed_edges ?
          `Menampilkan kolaborator di luar UNIB dari ${graph.metadata.publication_count} publikasi profil. Klik garis untuk melihat publikasi bersama.` :
          `Belum ditemukan kolaborator eksternal (di luar UNIB) dari ${graph.metadata.publication_count} publikasi profil.`) :
        (graph.displayed_edges ?
          `Menampilkan kolaborator sesama dosen UNIB dari ${graph.metadata.publication_count} publikasi profil. Klik garis untuk melihat publikasi bersama.` :
          `Belum ditemukan kolaborator sesama dosen UNIB dari ${graph.metadata.publication_count} publikasi profil.`);
    } else {
      $("dataset").textContent = defaultDatasetLabel;
      $("note").textContent = defaultDatasetNote;
    }
    view = {x: 0, y: 0, scale: 1};
    layout(); selectNode(focal); draw();
  } catch (e) {
    if (sequence !== requestId) return;
    error(e.message); $("summary").textContent = "Jejaring tidak dapat dimuat.";
    graph = null; nodes = []; edges = []; selected = null;
    $("selectedName").textContent = "—"; $("selectedMeta").textContent = "";
    $("degree").textContent = "0"; $("workCount").textContent = "0";
    $("neighbors").replaceChildren(); $("neighborCount").textContent = "0";
    $("refocus").disabled = true; draw();
  }
}
function layout() {
  const others = nodes.filter(n => !n.is_focal), cx = width / 2, cy = height * .49;
  for (const n of nodes) { n.x = cx; n.y = cy; }
  others.forEach((n, i) => {
    const angle = i * 2.3999632297;
    const radius = Math.sqrt((i + 1) / Math.max(1, others.length));
    n.x = cx + Math.cos(angle) * (width * .41) * radius;
    n.y = cy + Math.sin(angle) * (height * .36) * radius;
  });
  // Deterministic force relaxation. Run once; avoid perpetual movement.
  for (let step = 0; step < 150; step++) {
    const delta = new Map(nodes.map(n => [n.id, {x: 0, y: 0}]));
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], dx = a.x - b.x || .1, dy = a.y - b.y || .1;
      const d2 = Math.max(100, dx * dx + dy * dy), dist = Math.sqrt(d2), f = 2700 / d2;
      delta.get(a.id).x += dx / dist * f; delta.get(a.id).y += dy / dist * f;
      delta.get(b.id).x -= dx / dist * f; delta.get(b.id).y -= dy / dist * f;
    }
    for (const e of edges) {
      const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, dist = Math.hypot(dx, dy) || 1;
      const rest = e.is_focal ? Math.min(width * .29, 165) : 80;
      const f = (dist - rest) * .009;
      delta.get(e.a.id).x += dx / dist * f; delta.get(e.a.id).y += dy / dist * f;
      delta.get(e.b.id).x -= dx / dist * f; delta.get(e.b.id).y -= dy / dist * f;
    }
    for (const n of others) {
      const d = delta.get(n.id);
      n.x = Math.min(width - 45, Math.max(45, n.x + Math.max(-7, Math.min(7, d.x))));
      n.y = Math.min(height - 100, Math.max(105, n.y + Math.max(-7, Math.min(7, d.y))));
    }
  }
}
function circle(x, y, radius) { ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); }
function draw() {
  ctx.setTransform(devicePixelRatio || 1, 0, 0, devicePixelRatio || 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.save(); ctx.translate(view.x, view.y); ctx.scale(view.scale, view.scale);
  for (const e of [...edges.filter(e => !e.is_focal), ...edges.filter(e => e.is_focal)]) {
    const inPath = pathEdges.has(idKey(e.source, e.target));
    ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y);
    ctx.strokeStyle = inPath ? "#18a17d" : e.is_focal ? "#f1555e9c" : "#bec6d18c";
    ctx.lineWidth = inPath ? 3.5 : Math.min(8, .65 + Math.sqrt(e.weight) * .85);
    ctx.stroke();
  }
  for (const n of [...nodes.filter(n => !n.is_focal), ...nodes.filter(n => n.is_focal)]) {
    const radius = n.is_focal ? 21 : 14;
    if (selected?.id === n.id || pathNodeIds.has(n.id)) {
      circle(n.x, n.y, radius + 5); ctx.fillStyle = pathNodeIds.has(n.id) ? "#18a17d22" : "#1682eb13"; ctx.fill();
    }
    ctx.shadowColor = "#223e5538"; ctx.shadowBlur = 7; ctx.shadowOffsetY = 2;
    circle(n.x, n.y, radius); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = n.is_focal ? "#f1555e" :
      n.affiliation_scope === "external" ? "#d97706" : "#1682eb";
    ctx.lineWidth = n.is_focal ? 2.4 : 1.6; ctx.stroke();
    // Simple avatar glyph, echoing the supplied reference.
    ctx.lineWidth = 1.7;
    if (graph.level === "institution" ||
        (graph.level === "researcher_faculty" && n.type === "faculty")) {
      ctx.strokeRect(n.x - 5, n.y - 5, 10, 10);
      ctx.beginPath(); ctx.moveTo(n.x - 7, n.y + 6); ctx.lineTo(n.x + 7, n.y + 6); ctx.stroke();
      for (const x of [-2, 2]) { ctx.beginPath(); ctx.moveTo(n.x + x, n.y - 3); ctx.lineTo(n.x + x, n.y + 4); ctx.stroke(); }
    } else {
      circle(n.x, n.y - 3, 2.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(n.x, n.y + 4, 4, Math.PI, 0); ctx.stroke();
    }
    if (nodes.length <= 70 || n.is_focal || selected?.id === n.id || view.scale > 1.6) {
      ctx.font = `${n.is_focal ? "600 12" : "11"}px "Segoe UI", sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      let label = n.label;
      if (label.length > 28 && selected?.id !== n.id) label = label.slice(0, 26) + "…";
      ctx.strokeStyle = "#ffffffef"; ctx.lineWidth = 3; ctx.strokeText(label, n.x, n.y + radius + 7);
      ctx.fillStyle = "#58667b"; ctx.fillText(label, n.x, n.y + radius + 7);
    }
  }
  ctx.restore();
}
function resize() {
  width = canvas.clientWidth; height = canvas.clientHeight;
  canvas.width = Math.round(width * (devicePixelRatio || 1)); canvas.height = Math.round(height * (devicePixelRatio || 1));
  layout(); draw();
}
function selectNode(n) {
  selected = n;
  $("selectedName").textContent = n.label;
  const isMappedProfile = profileMapping && n.id === profileMapping.author_id;
  const candidateMethodLabels = {
    exact_unique_name: "nama lengkap unik",
    unique_initial_surname: "inisial dan nama belakang unik",
    unique_publication_title_and_year: `${((profileMapping && profileMapping.matching_model_work_ids) || []).length} pasangan judul/tahun publikasi`,
  };
  const identityNote = graph.level === "researcher_faculty" ?
    n.type === "faculty" ? "Fakultas dari program studi profil" : "Dosen pada profil yang dibuka" :
    graph.metadata?.source === "portal_publication_byline_aliases" ?
    n.is_focal ? "Profil dosen dari ID UNIB Scholar" :
      n.identity_status === "external_byline_collaborator" ?
        "Kolaborator eksternal (di luar UNIB)" :
      n.identity_status === "verified_portal_researcher" ?
        "Dosen UNIB · relasi publication_researchers" :
        `Dosen UNIB · kecocokan nama${n.matched_byline_labels?.length ? `: ${n.matched_byline_labels.join(", ")}` : ""}` :
    isMappedProfile ?
    profileMapping.confirmation === "user_confirmed" ?
      `Profil terkonfirmasi via SINTA ID ${profileMapping.sinta_id} · label sumber: ${profileMapping.source_label}` :
    profileMapping.confirmation === "database_researcher_id" ?
      `Profil terhubung melalui ID peneliti ${profileMapping.researcher_id} · publikasi portal: ${(profileMapping.source_publication_ids || []).length}` :
    profileMapping.confirmation.endsWith("_candidate") ?
      `Kandidat pemetaan: ${candidateMethodLabels[profileMapping.match_method] || "kecocokan nama"} · identitas belum diverifikasi` :
      "" :
    n.identity_scope === "work_only" ?
    "ID sementara khusus karya ini · identitas antar-karya belum diverifikasi" : n.identity_status === "unverified_author_label" ?
    "Label nama dari sumber · identitas belum diverifikasi" :
    graph.level === "author" ? (n.faculty || "Fakultas belum tersedia") :
    "Jejaring institusi berdasarkan afiliasi pada karya";
  const department = n.department || n.faculty;
  $("selectedMeta").textContent = [identityNote, department].filter(Boolean).join(" · ");
  $("degree").textContent = n.degree; $("workCount").textContent = n.work_count;
  const researcherFacultyMode = graph.level === "researcher_faculty";
  const portalProfileNetwork = graph.metadata?.source === "portal_publication_byline_aliases";
  $("degreeLabel").textContent = researcherFacultyMode ? "Relasi" : "Kolaborator";
  $("workCountLabel").textContent = researcherFacultyMode || portalProfileNetwork ? "Publikasi" : "Karya";
  $("metricNote").textContent = researcherFacultyMode ?
    "Relasi dosen–fakultas berdasarkan program studi profil." :
    portalProfileNetwork ?
      "Jumlah publikasi bersama dari relasi kandidat; bukti tiap publikasi dapat dibuka." :
    "Metrik pada seluruh graf sesuai filter.";
  $("neighborsTitle").textContent = researcherFacultyMode ? "Terhubung dengan" : "Kolaborator langsung";
  $("refocus").hidden = researcherFacultyMode || portalProfileNetwork;
  $("refocus").disabled = n.is_focal;
  renderNeighbors(); draw();
}
function renderNeighbors() {
  if (!selected) return;
  const term = $("search").value.toLocaleLowerCase("id");
  const connected = edges.filter(e => e.source === selected.id || e.target === selected.id).sort((a, b) => b.weight - a.weight || a.source.localeCompare(b.source));
  $("neighbors").replaceChildren(); $("neighborCount").textContent = connected.length;
  for (const e of connected) {
    const n = e.a.id === selected.id ? e.b : e.a;
    if (!n.label.toLocaleLowerCase("id").includes(term)) continue;
    const row = document.createElement("div");
    row.className = graph.level === "researcher_faculty" ?
      "neighbor-row researcher-faculty-row" : "neighbor-row";
    const name = document.createElement("button"); name.textContent = n.label;
    name.onclick = () => selectNode(n);
    if (graph.level === "researcher_faculty") {
      const relation = document.createElement("small");
      relation.textContent = e.department ? `Program studi: ${e.department}` : "Program studi profil belum tersedia";
      row.append(name, relation);
    } else {
      const evidenceUnit = graph.metadata?.source === "portal_publication_byline_aliases" ?
        "publikasi" : "karya";
      const evidence = document.createElement("button");
      evidence.textContent = `${e.weight} ${evidenceUnit}`;
      evidence.setAttribute("aria-label", `Lihat ${e.weight} ${evidenceUnit} bersama ${selected.label} dan ${n.label}`);
      evidence.onclick = () => showEvidence(e);
      row.append(name, evidence);
    }
    $("neighbors").append(row);
  }
  if (!$("neighbors").children.length) {
    const p = document.createElement("p"); p.className = "metric-note";
    p.textContent = graph.level === "researcher_faculty" && graph.metadata.mapping_status === "unmapped" ?
      "Tidak ada program studi terpetakan untuk profil ini." :
      graph.metadata?.source === "portal_publication_byline_aliases" ?
        selected.is_focal ?
          (graph.metadata?.scope === "external" ?
            "Tidak ditemukan kolaborator eksternal (di luar UNIB) pada publikasi profil ini." :
            "Tidak ditemukan kolaborator internal (sesama dosen UNIB) pada publikasi profil ini.") :
          "Tampilan ini memuat kolaborator langsung dari profil; relasi lanjutan belum dimuat." :
      term ? "Nama tidak ditemukan pada relasi yang tampil." : "Belum ada relasi pada filter dan batas tampilan ini.";
    $("neighbors").append(p);
  }
}
async function showEvidence(edge) {
  const sequence = ++detailId, version = requestId;
  const p = filters();
  p.set("source", edge.source); p.set("target", edge.target);
  try {
    let data;
    if (graph.metadata?.source === "portal_publication_byline_aliases" && profileNetworkId) {
      const coauthor = edge.a.id === graph.focal_id ? edge.b : edge.a;
      data = await researcherNetworkEvidenceApi(profileNetworkId, coauthor);
    } else {
      data = await api("evidence", p);
    }
    if (sequence !== detailId || version !== requestId) return;
    const evidenceUnit = graph.metadata?.source === "portal_publication_byline_aliases" ?
      "publikasi" : "karya";
    $("evidenceTitle").textContent = `${edge.a.label} × ${edge.b.label} · ${data.weight} ${evidenceUnit}`;
    $("works").replaceChildren();
    for (const work of data.works) {
      const li = document.createElement("li"); li.textContent = work.title;
      const small = document.createElement("small");
      small.textContent = `${work.year ?? "Tahun belum tersedia"} · ${work.kind} · ${work.source || "Sumber belum tersedia"} · ${work.work_id}`;
      li.append(small); $("works").append(li);
      if (work.source_records?.length) {
        for (const record of work.source_records) {
          const sourceRecord = document.createElement("small");
          sourceRecord.textContent = `Rekaman ${record.publication_id} · ${record.source || "sumber tidak tersedia"}` +
            (record.review_status ? ` · status: ${record.review_status}` : "");
          li.append(sourceRecord);
          if (record.raw_authors) {
            const authors = document.createElement("small");
            authors.textContent = `Penulis pada sumber: ${record.raw_authors}`;
            li.append(authors);
          }
          if (record.author_match_evidence) {
            const match = document.createElement("small");
            match.textContent = `Dasar pencocokan profil: ${record.author_match_evidence}`;
            li.append(match);
          }
          if (record.external_url) {
            try {
              const url = new URL(record.external_url);
              if (["https:", "http:"].includes(url.protocol)) {
                const link = document.createElement("a");
                link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer";
                link.textContent = "Buka publikasi";
                li.append(link);
              }
            } catch (_) { /* Invalid source URL is not rendered as a link. */ }
          }
        }
      } else {
        if (work.raw_authors) {
          const authors = document.createElement("small");
          authors.textContent = `Penulis pada sumber: ${work.raw_authors}`;
          li.append(authors);
        }
        if (work.author_match_evidence) {
          const match = document.createElement("small");
          match.textContent = `Dasar pencocokan profil: ${work.author_match_evidence}`;
          li.append(match);
        }
        if (work.review_status) {
          const review = document.createElement("small");
          review.textContent = `Status verifikasi publikasi: ${work.review_status}`;
          li.append(review);
        }
        if (work.external_url) {
          try {
            const url = new URL(work.external_url);
            if (["https:", "http:"].includes(url.protocol)) {
              const link = document.createElement("a");
              link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer";
              link.textContent = "Buka publikasi";
              li.append(link);
            }
          } catch (_) { /* Invalid source URL is not rendered as a link. */ }
        }
      }
      if (work.linked_researchers?.length) {
        const linkedProfiles = document.createElement("small");
        linkedProfiles.textContent = `Profil peneliti terhubung: ${work.linked_researchers.map((researcher) =>
          `${researcher.name} — ${researcher.faculty_name} (${researcher.department})`
        ).join("; ")}`;
        li.append(linkedProfiles);
      }
      if (work.source_csv_record) {
        const provenance = document.createElement("small");
        provenance.textContent = `Rekaman CSV ke-${work.source_csv_record}` +
          (work.authors_truncated === "yes" ? " · daftar penulis terpotong pada sumber" : "");
        li.append(provenance);
      }
      const sourceUrl = work.affiliation_evidence || work.authorship_evidence;
      if (sourceUrl) {
        try {
          const url = new URL(sourceUrl);
          if (["https:", "http:"].includes(url.protocol)) {
            const link = document.createElement("a");
            link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer";
            link.textContent = "Buka sumber bukti"; li.append(link);
          }
        } catch (_) { /* Invalid source URL is not rendered as a link. */ }
      }
      if (work.evidence_locator) {
        const locator = document.createElement("small");
        locator.textContent = work.evidence_locator; li.append(locator);
      }
    }
    $("evidence").hidden = false;
    $("evidence").scrollIntoView({behavior: "auto", block: "nearest"});
  } catch (e) { if (sequence === detailId) error(e.message); }
}
function point(event) {
  const r = canvas.getBoundingClientRect();
  return {x: (event.clientX - r.left - view.x) / view.scale, y: (event.clientY - r.top - view.y) / view.scale};
}
function hitNode(p) { return [...nodes].reverse().find(n => Math.hypot(n.x - p.x, n.y - p.y) < (n.is_focal ? 25 : 19)); }
function hitEdge(p) {
  let best, distance = 5 / view.scale;
  for (const e of edges) {
    const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y;
    const t = Math.max(0, Math.min(1, ((p.x - e.a.x) * dx + (p.y - e.a.y) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(p.x - e.a.x - dx * t, p.y - e.a.y - dy * t);
    if (d < distance) { distance = d; best = e; }
  }
  return best;
}
canvas.addEventListener("pointerdown", e => {
  const p = point(e);
  active = {node: hitNode(p), x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false};
  canvas.setPointerCapture(e.pointerId); $("tooltip").hidden = true;
});
canvas.addEventListener("pointermove", e => {
  const p = point(e);
  if (active) {
    if (Math.hypot(e.clientX - active.startX, e.clientY - active.startY) > 4) active.moved = true;
    if (active.moved) {
      if (active.node) { active.node.x = p.x; active.node.y = p.y; }
      else { view.x += e.clientX - active.x; view.y += e.clientY - active.y; }
    }
    active.x = e.clientX; active.y = e.clientY; draw(); return;
  }
  const node = hitNode(p), edge = node ? null : hitEdge(p);
  hover = node || edge;
  canvas.style.cursor = hover ? "pointer" : "grab";
  $("tooltip").hidden = !hover;
  if (hover) {
    $("tooltip").textContent = graph.level === "researcher_faculty" ?
      node ? node.label : `Program studi profil: ${edge.department || "belum tersedia"}` :
      node ? `${node.label} · ${node.degree} kolaborator` : `${edge.a.label} × ${edge.b.label}: ${edge.weight} karya bersama`;
    const rect = canvas.getBoundingClientRect();
    $("tooltip").style.left = Math.max(8, Math.min(width - 238, e.clientX - rect.left + 15)) + "px";
    $("tooltip").style.top = Math.max(75, Math.min(height - 120, e.clientY - rect.top + 15)) + "px";
  }
});
canvas.addEventListener("pointerup", e => {
  if (active && !active.moved) {
    const node = hitNode(point(e));
    if (node) selectNode(node);
    else {
      const edge = hitEdge(point(e));
      if (edge && graph.level !== "researcher_faculty") showEvidence(edge);
    }
  }
  active = null;
});
canvas.addEventListener("pointercancel", () => { active = null; });
canvas.addEventListener("pointerleave", () => { $("tooltip").hidden = true; });
function zoom(factor, cx = width / 2, cy = height / 2) {
  const next = Math.min(4, Math.max(.35, view.scale * factor)), ratio = next / view.scale;
  view.x = cx - (cx - view.x) * ratio; view.y = cy - (cy - view.y) * ratio; view.scale = next; draw();
}
canvas.addEventListener("wheel", e => {
  e.preventDefault(); const r = canvas.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top);
}, {passive: false});
$("zoomIn").onclick = () => zoom(1.2); $("zoomOut").onclick = () => zoom(1 / 1.2);
$("reset").onclick = () => { view = {x: 0, y: 0, scale: 1}; layout(); draw(); };
$("refocus").onclick = () => { if (selected) { $("focal").value = selected.id; loadNetwork(); } };
$("level").onchange = () => {
  $("profileUnmapped").hidden = true;
  syncLevelFilters(); populatePeople(); loadNetwork();
};
if ($("scope")) {
  $("scope").onchange = () => {
    syncLevelFilters();
    loadNetwork();
  };
}
for (const id of ["focal", "yearFrom", "yearTo", "depth", "kind", "topic", "sdg", "minWeight", "maxNodes", "evidenceScope"]) $(id).onchange = loadNetwork;
$("search").oninput = renderNeighbors;
$("advanced").onclick = () => { $("filters").hidden = !$("filters").hidden; $("advanced").setAttribute("aria-expanded", !$("filters").hidden); };
$("closeEvidence").onclick = () => { ++detailId; $("evidence").hidden = true; };
$("findPath").onclick = async () => {
  const version = requestId;
  const p = filters();
  p.set("source", $("focal").value); p.set("target", $("target").value); p.set("metric", $("metric").value);
  try {
    const data = await api("path", p);
    if (version !== requestId) return;
    pathEdges.clear(); pathNodeIds.clear();
    if (!data.found) $("pathResult").textContent = "Tidak ada jalur pada graf sesuai filter ini.";
    else {
      const list = $("level").value === "author" ? catalog.authors : catalog.institutions;
      const labels = new Map(list.map(n => [n.author_id || n.institution_id, n.name]));
      data.path.forEach(n => pathNodeIds.add(n));
      data.edges.forEach(e => pathEdges.add(idKey(e.source, e.target)));
      const hidden = data.path.some(id => !nodes.some(n => n.id === id));
      $("pathResult").textContent = data.path.map(id => labels.get(id)).join(" → ") +
        ` · ${data.hops} langkah · biaya ${Number(data.cost.toFixed(3))}` +
        (hidden ? ". Sebagian jalur berada di luar tampilan; tambah kedalaman atau batas simpul." : ". Jalur ditandai hijau.");
    }
    draw();
  } catch (e) { if (version === requestId) error(e.message); }
};
async function init() {
  try {
    catalog = await api("catalog");
    const researcherId = new URLSearchParams(location.search).get("researcher_id");
    try {
      const facultyParams = new URLSearchParams();
      if (researcherId) facultyParams.set("researcher_id", researcherId);
      facultyCatalog = await facultyCatalogApi(facultyParams);
    } catch (facultyError) {
      console.error("Katalog jejaring fakultas tidak tersedia:", facultyError);
      const researcherFacultyOption = $("level").querySelector('option[value="researcher_faculty"]');
      researcherFacultyOption.disabled = true;
      researcherFacultyOption.textContent = "Antar-fakultas (backend tidak tersedia)";
    }
    const researcherFacultyOption = $("level").querySelector('option[value="researcher_faculty"]');
    const researcherOption = $("level").querySelector('option[value="author"]');
    if (!researcherId) {
      researcherFacultyOption.disabled = true;
      researcherFacultyOption.textContent = "Antar-fakultas (buka dari profil peneliti)";
    } else if (!facultyCatalog?.researcher) {
      researcherFacultyOption.disabled = true;
      researcherFacultyOption.textContent = "Antar-fakultas (profil tidak tersedia)";
    }
    $("dataset").textContent = catalog.is_demo ? "DEMO · DATA SIMULASI" :
      catalog.metadata?.provisional ? `${catalog.metadata.sample_rows} BARIS · BELUM TERVERIFIKASI` : "DATA PENGGUNA";
    if (!catalog.institutions.length) {
      const institutionOption = $("level").querySelector('option[value="institution"]');
      institutionOption.disabled = true; institutionOption.textContent = "Antar-universitas (afiliasi belum tersedia)";
    }
    $("note").textContent = catalog.is_demo ? "Seluruh nama, karya, dan hubungan dalam demo adalah simulasi." :
      catalog.metadata?.provisional ? "Data riil dalam percobaan. Jumlah simpul bukan jumlah dosen unik yang sudah diverifikasi." :
      `Cakupan bergantung pada kelengkapan metadata. ${catalog.warnings.join(". ")}`;
    defaultDatasetLabel = $("dataset").textContent;
    defaultDatasetNote = $("note").textContent;
    if (researcherId) {
      profileNetworkId = researcherId;
      const requestedScope = new URLSearchParams(location.search).get("scope");
      if ($("scope")) {
        $("scope").value = requestedScope === "external" ? "external" : "internal";
      }
      researcherOption.disabled = false;
      researcherOption.textContent = "Antar-peneliti · data publikasi profil";
      $("profileUnmapped").hidden = true;
    }
    for (const year of catalog.years) { option($("yearFrom"), year, year); option($("yearTo"), year, year); }
    for (const topic of catalog.topics) option($("topic"), topic, topic);
    for (const sdg of catalog.sdgs) option($("sdg"), sdg, `SDG ${sdg}`);
    syncLevelFilters(); populatePeople(); resize(); await loadNetwork();
  } catch (e) { error(e.message); }
}
new ResizeObserver(resize).observe(canvas);
init();
