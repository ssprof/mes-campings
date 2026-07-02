const STORAGE_KEY = "mes-campings-local-v1";
const LITTORAL_LABELS = {
  mediterranee: "Méditerranée",
  atlantique: "Atlantique",
  aucun: "Pas au bord de l'eau",
};

let baseData = [];      // contenu de data/campings.json tel que chargé
let localOverrides = {}; // { [id]: campingObject } modifications locales (ajouts/édits/rang)
let deletedIds = [];     // ids supprimés localement
let state = { filter: "tous", sort: "rang", search: "" };
let currentAvisCount = 0;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

async function init() {
  try {
    const res = await fetch("data/campings.json", { cache: "no-store" });
    baseData = await res.json();
  } catch (e) {
    baseData = [];
  }
  loadLocalState();
  render();
  bindEvents();
}

function loadLocalState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    localOverrides = parsed.overrides || {};
    deletedIds = parsed.deleted || [];
  } catch (e) {
    localOverrides = {};
    deletedIds = [];
  }
}

function saveLocalState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ overrides: localOverrides, deleted: deletedIds })
  );
}

function getAllCampings() {
  const map = new Map();
  baseData.forEach((c) => map.set(c.id, c));
  Object.values(localOverrides).forEach((o) => {
    const base = map.get(o.id) || {};
    map.set(o.id, { ...base, ...o });
  });
  deletedIds.forEach((id) => map.delete(id));
  return Array.from(map.values());
}

function slugify(str) {
  return (
    str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "camping"
  );
}

function uniqueId(nom) {
  const base = slugify(nom);
  const existing = new Set(getAllCampings().map((c) => c.id));
  let id = base;
  let i = 2;
  while (existing.has(id)) {
    id = `${base}-${i}`;
    i++;
  }
  return id;
}

// ---------- Rendu grille ----------

function render() {
  const grid = $("#grid");
  const empty = $("#empty-state");
  let list = getAllCampings();

  if (state.filter !== "tous") {
    list = list.filter((c) => (c.littoral || "aucun") === state.filter);
  }
  if (state.search.trim()) {
    const q = state.search.trim().toLowerCase();
    list = list.filter((c) => c.nom.toLowerCase().includes(q));
  }

  list = list.slice().sort((a, b) => {
    if (state.sort === "nom") return a.nom.localeCompare(b.nom);
    if (state.sort === "date") return (b.dateVisite || "").localeCompare(a.dateVisite || "");
    // rang: sans rang à la fin
    const ra = a.rang ?? Infinity;
    const rb = b.rang ?? Infinity;
    return ra - rb;
  });

  grid.innerHTML = "";
  empty.hidden = list.length !== 0;

  list.forEach((c) => {
    const card = document.createElement("div");
    card.className = "card";
    const photo = (c.photos && c.photos[0]) || "";
    card.innerHTML = `
      <div class="card-photo" style="${photo ? `background-image:url('${photo}')` : ""}">
        ${c.rang ? `<span class="rank-badge">${c.rang}</span>` : ""}
        <button type="button" class="card-edit-btn" title="Modifier ce camping">✏️</button>
      </div>
      <div class="card-body">
        <h3>${escapeHtml(c.nom)}</h3>
        <div class="card-meta">${dateRangeLabel(c)}</div>
        <div class="card-badges">
          <span class="badge badge-${c.littoral || "aucun"}">${LITTORAL_LABELS[c.littoral || "aucun"]}</span>
          ${c.distancePlage ? `<span class="badge badge-distance">🏖️ ${escapeHtml(c.distancePlage)}</span>` : ""}
        </div>
      </div>
    `;
    card.addEventListener("click", () => openDetail(c.id));
    card.querySelector(".card-edit-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openForm(c.id);
    });
    grid.appendChild(card);
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

function formatDateFr(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function computeDuree(dateDebut, dateFin) {
  if (!dateDebut || !dateFin) return "";
  const d1 = new Date(dateDebut);
  const d2 = new Date(dateFin);
  const nuits = Math.round((d2 - d1) / 86400000);
  if (isNaN(nuits) || nuits <= 0) return "";
  const semaines = Math.floor(nuits / 7);
  const jours = nuits % 7;
  const partSemaines = semaines > 0 ? `${semaines} semaine${semaines > 1 ? "s" : ""}` : "";
  const partJours = jours > 0 ? `${jours} jour${jours > 1 ? "s" : ""}` : "";
  return [partSemaines, partJours].filter(Boolean).join(" et ");
}

function dateRangeLabel(c) {
  if (!c.dateVisite) return "";
  const duree = computeDuree(c.dateVisite, c.dateFin);
  let label = `📅 ${formatDateFr(c.dateVisite)}`;
  if (c.dateFin) label += ` → ${formatDateFr(c.dateFin)}`;
  if (duree) label += ` (${duree})`;
  return label;
}

// ---------- Vue détail ----------

function openDetail(id) {
  const c = getAllCampings().find((x) => x.id === id);
  if (!c) return;
  const body = $("#detail-body");
  const avisHtml = (c.avis || [])
    .map(
      (a) => `
      <div class="avis-card">
        <div><strong>${escapeHtml(a.source || "Avis")}</strong> ${a.note ? `<span class="avis-note">${escapeHtml(String(a.note))}</span>` : ""}</div>
        <div>${escapeHtml(a.commentaire || "")}</div>
        ${a.lien ? `<a href="${a.lien}" target="_blank" rel="noopener">Voir la source</a>` : ""}
      </div>`
    )
    .join("") || "<p class='hint'>Aucun avis enregistré.</p>";

  const photosHtml = (c.photos || [])
    .map((p) => `<img src="${p}" alt="Photo ${escapeHtml(c.nom)}">`)
    .join("");

  const mapsLink = c.adresse
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.adresse)}`
    : null;

  body.innerHTML = `
    <div class="detail-header">
      <h2>${escapeHtml(c.nom)}</h2>
      <div class="card-badges">
        <span class="badge badge-${c.littoral || "aucun"}">${LITTORAL_LABELS[c.littoral || "aucun"]}</span>
        ${c.distancePlage ? `<span class="badge badge-distance">🏖️ ${escapeHtml(c.distancePlage)} de la plage</span>` : ""}
      </div>
    </div>
    ${c.adresse ? `<p>📍 ${escapeHtml(c.adresse)} ${mapsLink ? `— <a href="${mapsLink}" target="_blank" rel="noopener">voir sur la carte</a>` : ""}</p>` : ""}
    ${c.telephone ? `<p>📞 <a href="tel:${c.telephone}">${escapeHtml(c.telephone)}</a></p>` : ""}
    ${c.emplacement ? `<p>⛺ Emplacement : ${escapeHtml(c.emplacement)}</p>` : ""}
    ${c.dateVisite ? `<p>${dateRangeLabel(c)}</p>` : ""}
    ${photosHtml ? `<div class="detail-section"><h4>Photos</h4><div class="detail-photos">${photosHtml}</div></div>` : ""}
    ${c.plan ? `<div class="detail-section detail-plan"><h4>Plan du camping</h4><img src="${c.plan}" alt="Plan"></div>` : ""}
    <div class="detail-section"><h4>Avis internet</h4>${avisHtml}</div>
    <div class="form-actions">
      <button class="btn btn-secondary" id="btn-edit-detail">Modifier</button>
    </div>
  `;
  $("#btn-edit-detail").addEventListener("click", () => {
    closeModal($("#modal-detail"));
    openForm(c.id);
  });
  openModal($("#modal-detail"));
}

// ---------- Formulaire ajout/édition ----------

function openForm(id) {
  currentAvisCount = 0;
  const form = $("#camping-form");
  form.reset();
  $("#f-plan-preview").hidden = true;
  $("#f-plan-preview").removeAttribute("data-value");
  $("#f-photos-preview").innerHTML = "";
  $("#f-avis-list").innerHTML = "";
  $("#btn-delete").hidden = true;
  $("#f-duree").textContent = "";

  if (id) {
    const c = getAllCampings().find((x) => x.id === id);
    $("#form-title").textContent = "Modifier le camping";
    $("#f-id").value = c.id;
    $("#f-nom").value = c.nom || "";
    $("#f-adresse").value = c.adresse || "";
    $("#f-telephone").value = c.telephone || "";
    $("#f-littoral").value = c.littoral || "aucun";
    $("#f-distance-plage").value = c.distancePlage || "";
    $("#f-emplacement").value = c.emplacement || "";
    $("#f-date").value = c.dateVisite || "";
    $("#f-date-fin").value = c.dateFin || "";
    updateDureePreview();
    if (c.plan) {
      $("#f-plan-preview").src = c.plan;
      $("#f-plan-preview").dataset.value = c.plan;
      $("#f-plan-preview").hidden = false;
    }
    (c.photos || []).forEach((p) => addPhotoPreview(p));
    (c.avis || []).forEach((a) => addAvisRow(a));
    $("#btn-delete").hidden = false;
  } else {
    $("#form-title").textContent = "Ajouter un camping";
    $("#f-id").value = "";
  }
  openModal($("#modal-form"));
}

function updateDureePreview() {
  const duree = computeDuree($("#f-date").value, $("#f-date-fin").value);
  $("#f-duree").textContent = duree ? `Durée du séjour : ${duree}` : "";
}

function addPhotoPreview(dataUrl) {
  const img = document.createElement("img");
  img.src = dataUrl;
  img.dataset.value = dataUrl;
  img.title = "Cliquer pour retirer";
  img.addEventListener("click", () => img.remove());
  $("#f-photos-preview").appendChild(img);
}

function addAvisRow(avis = {}) {
  const idx = currentAvisCount++;
  const div = document.createElement("div");
  div.className = "avis-item";
  div.dataset.idx = idx;
  div.innerHTML = `
    <input type="text" placeholder="Source (Google, TripAdvisor...)" class="avis-source" value="${escapeHtml(avis.source || "")}">
    <input type="text" placeholder="Note (ex: 4.2/5)" class="avis-note" value="${escapeHtml(avis.note || "")}">
    <textarea placeholder="Résumé de l'avis" class="avis-commentaire">${escapeHtml(avis.commentaire || "")}</textarea>
    <input type="text" placeholder="Lien vers la source" class="avis-lien" value="${escapeHtml(avis.lien || "")}">
    <button type="button" class="avis-remove">Retirer cet avis</button>
  `;
  div.querySelector(".avis-remove").addEventListener("click", () => div.remove());
  $("#f-avis-list").appendChild(div);
}

function resizeImage(file, maxDim = 1200, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function collectAvisFromForm() {
  return Array.from($$(".avis-item")).map((div) => ({
    source: div.querySelector(".avis-source").value.trim(),
    note: div.querySelector(".avis-note").value.trim(),
    commentaire: div.querySelector(".avis-commentaire").value.trim(),
    lien: div.querySelector(".avis-lien").value.trim(),
  }));
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const existingId = $("#f-id").value;
  const nom = $("#f-nom").value.trim();
  if (!nom) return;

  const id = existingId || uniqueId(nom);
  const existing = getAllCampings().find((c) => c.id === id) || {};

  const planPreview = $("#f-plan-preview");
  const plan = planPreview.hidden ? "" : planPreview.dataset.value || planPreview.src;

  const photos = Array.from($("#f-photos-preview").querySelectorAll("img")).map(
    (img) => img.dataset.value
  );

  const camping = {
    id,
    nom,
    adresse: $("#f-adresse").value.trim(),
    telephone: $("#f-telephone").value.trim(),
    littoral: $("#f-littoral").value,
    distancePlage: $("#f-distance-plage").value.trim(),
    emplacement: $("#f-emplacement").value.trim(),
    dateVisite: $("#f-date").value,
    dateFin: $("#f-date-fin").value,
    plan,
    photos,
    avis: collectAvisFromForm(),
    rang: existing.rang ?? null,
  };

  localOverrides[id] = camping;
  saveLocalState();
  closeModal($("#modal-form"));
  render();
}

function handleDelete() {
  const id = $("#f-id").value;
  if (!id) return;
  if (!confirm("Supprimer définitivement ce camping ?")) return;
  delete localOverrides[id];
  if (!deletedIds.includes(id)) deletedIds.push(id);
  saveLocalState();
  closeModal($("#modal-form"));
  render();
}

// ---------- Classement (drag & drop) ----------

function openRanking() {
  const list = getAllCampings()
    .slice()
    .sort((a, b) => (a.rang ?? Infinity) - (b.rang ?? Infinity) || a.nom.localeCompare(b.nom));
  const ul = $("#ranking-list");
  ul.innerHTML = "";
  list.forEach((c, i) => {
    const li = document.createElement("li");
    li.draggable = true;
    li.dataset.id = c.id;
    const photo = (c.photos && c.photos[0]) || "";
    li.innerHTML = `
      <span class="drag-handle">☰</span>
      <span class="rank-num">${i + 1}</span>
      <img class="r-photo" src="${photo}" onerror="this.style.visibility='hidden'">
      <span>${escapeHtml(c.nom)}</span>
    `;
    ul.appendChild(li);
  });
  enableDragAndDrop(ul);
  openModal($("#modal-ranking"));
}

function enableDragAndDrop(ul) {
  let dragged = null;
  ul.querySelectorAll("li").forEach((li) => {
    li.addEventListener("dragstart", () => {
      dragged = li;
      li.classList.add("dragging");
    });
    li.addEventListener("dragend", () => {
      li.classList.remove("dragging");
      dragged = null;
      persistRankingOrder(ul);
    });
    li.addEventListener("dragover", (e) => {
      e.preventDefault();
      const after = getDragAfterElement(ul, e.clientY);
      if (after == null) ul.appendChild(dragged);
      else ul.insertBefore(dragged, after);
      updateRankNumbers(ul);
    });
  });
}

function getDragAfterElement(container, y) {
  const items = [...container.querySelectorAll("li:not(.dragging)")];
  return items.reduce(
    (closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }
      return closest;
    },
    { offset: Number.NEGATIVE_INFINITY, element: null }
  ).element;
}

function updateRankNumbers(ul) {
  ul.querySelectorAll("li").forEach((li, i) => {
    li.querySelector(".rank-num").textContent = i + 1;
  });
}

function persistRankingOrder(ul) {
  const ids = Array.from(ul.querySelectorAll("li")).map((li) => li.dataset.id);
  ids.forEach((id, i) => {
    const c = getAllCampings().find((x) => x.id === id);
    if (!c) return;
    localOverrides[id] = { ...c, rang: i + 1 };
  });
  saveLocalState();
  render();
}

// ---------- Export / reset ----------

function exportJson() {
  const data = getAllCampings().sort((a, b) => (a.rang ?? Infinity) - (b.rang ?? Infinity));
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "campings.json";
  a.click();
  URL.revokeObjectURL(url);
}

function resetLocal() {
  if (
    !confirm(
      "Attention : ceci efface définitivement toutes les modifications et tous les campings ajoutés uniquement dans ce navigateur (non exportés/poussés sur GitHub). Continuer ?"
    )
  )
    return;
  localStorage.removeItem(STORAGE_KEY);
  localOverrides = {};
  deletedIds = [];
  render();
}

// ---------- Modales & events ----------

function openModal(modal) {
  modal.hidden = false;
}
function closeModal(modal) {
  modal.hidden = true;
}

function bindEvents() {
  $("#btn-add").addEventListener("click", () => openForm(null));
  $("#btn-ranking").addEventListener("click", openRanking);
  $("#btn-export").addEventListener("click", exportJson);
  $("#btn-reset").addEventListener("click", resetLocal);
  $("#btn-delete").addEventListener("click", handleDelete);
  $("#btn-add-avis").addEventListener("click", () => addAvisRow());
  $("#camping-form").addEventListener("submit", handleFormSubmit);

  $$("[data-close]").forEach((btn) =>
    btn.addEventListener("click", (e) => closeModal(e.target.closest(".modal")))
  );
  $$(".modal").forEach((modal) =>
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal(modal);
    })
  );

  $("#search").addEventListener("input", (e) => {
    state.search = e.target.value;
    render();
  });
  $("#sort").addEventListener("change", (e) => {
    state.sort = e.target.value;
    render();
  });
  $$(".filter-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      $$(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.filter = btn.dataset.filter;
      render();
    })
  );

  $("#f-plan").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const dataUrl = await resizeImage(file);
    $("#f-plan-preview").src = dataUrl;
    $("#f-plan-preview").dataset.value = dataUrl;
    $("#f-plan-preview").hidden = false;
  });

  $("#f-date").addEventListener("input", updateDureePreview);
  $("#f-date-fin").addEventListener("input", updateDureePreview);

  $("#f-photos").addEventListener("change", async (e) => {
    for (const file of e.target.files) {
      const dataUrl = await resizeImage(file);
      addPhotoPreview(dataUrl);
    }
    e.target.value = "";
  });
}

init();
