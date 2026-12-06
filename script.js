let data = JSON.parse(localStorage.getItem("putovka") || "[]");

// Fuel data persistence
let fuelData = JSON.parse(localStorage.getItem("putovka_fuel") || "{}");

function save() {
  localStorage.setItem("putovka", JSON.stringify(data));
}

function saveFuel() {
  fuelData = {
    kmStart:   document.getElementById("kmStart").value,
    kmEnd:     document.getElementById("kmEnd").value,
    fuelStart: document.getElementById("fuelStart").value,
    fuelEnd:   document.getElementById("fuelEnd").value,
  };
  localStorage.setItem("putovka_fuel", JSON.stringify(fuelData));
}

function loadFuel() {
  if (fuelData.kmStart   !== undefined) document.getElementById("kmStart").value   = fuelData.kmStart;
  if (fuelData.kmEnd     !== undefined) document.getElementById("kmEnd").value     = fuelData.kmEnd;
  if (fuelData.fuelStart !== undefined) document.getElementById("fuelStart").value = fuelData.fuelStart;
  if (fuelData.fuelEnd   !== undefined) document.getElementById("fuelEnd").value   = fuelData.fuelEnd;
}

function addSection() {
  data.push({
    date: new Date().toISOString().split("T")[0],
    place: "",
    arrival: "",
    departure: "",
    load: "00:00",
    break: "00:00",
    kmLoad: "",
    kmEmpty: "",
  });
  render();
}

function clearAll() {
  if (confirm("Opravdu smazat vše?")) {
    data = [];
    fuelData = {};
    save();
    localStorage.removeItem("putovka_fuel");
    render();
    document.getElementById("kmStart").value = "";
    document.getElementById("kmEnd").value = "";
    document.getElementById("fuelStart").value = "";
    document.getElementById("fuelEnd").value = "";
    document.getElementById("fuelResult").innerHTML = "";
  }
}

function update(i, key, value) {
  data[i][key] = value;
  save();
  render();
}

function removeSection(i) {
  data.splice(i, 1);
  save();
  render();
}

function parseTime(t) {
  if (!t) return 0;
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function diffTime(start, end) {
  if (!start || !end) return 0;
  let diff = parseTime(end) - parseTime(start);
  if (diff < 0) diff += 1440; // přes půlnoc
  return diff;
}

function fmt(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m}m`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Vrátí vypočtené hodnoty pro každý úsek (nezapisuje do data[])
function calcSections() {
  return data.map((d, i) => {
    const waitMin = Math.max(0, diffTime(d.arrival, d.departure) - parseTime(d.load));
    const driveMin = i < data.length - 1
      ? diffTime(d.departure, data[i + 1].arrival)
      : 0;
    const netDriveMin = Math.max(0, driveMin - parseTime(d.break));
    return { waitMin, driveMin, netDriveMin };
  });
}

function calcSummary(sections) {
  let totalDrive = 0, totalBreak = 0, totalLoad = 0, totalWait = 0;
  let totalKmLoad = 0, totalKmEmpty = 0;

  data.forEach((d, i) => {
    totalLoad   += parseTime(d.load);
    totalWait   += sections[i].waitMin;
    totalDrive  += sections[i].netDriveMin;
    if (i < data.length - 1) {
      totalBreak  += parseTime(d.break);
      totalKmLoad  += parseFloat(d.kmLoad)  || 0;
      totalKmEmpty += parseFloat(d.kmEmpty) || 0;
    }
  });

  const totalAll = totalDrive + totalBreak + totalLoad + totalWait;

  document.getElementById("summary").innerHTML = `
    <div class="summary-header">
      <p class="eyebrow">Přehled cesty</p>
      <h2>Souhrn</h2>
    </div>
    <div class="summary-grid">
      <div class="summary-item"><span>Jízda</span><strong>${fmt(totalDrive)}</strong></div>
      <div class="summary-item"><span>Pauzy</span><strong>${fmt(totalBreak)}</strong></div>
      <div class="summary-item"><span>Nakládka</span><strong>${fmt(totalLoad)}</strong></div>
      <div class="summary-item"><span>Čekání</span><strong>${fmt(totalWait)}</strong></div>
      <div class="summary-item"><span>Km ložené</span><strong>${totalKmLoad}</strong></div>
      <div class="summary-item"><span>Km prázdné</span><strong>${totalKmEmpty}</strong></div>
    </div>
    <div class="summary-total"><span>Celkový čas</span><strong>${fmt(totalAll)}</strong></div>
  `;
}

function calcFuel() {
  saveFuel(); // Uložit při každé změně

  const kmS = parseFloat(document.getElementById("kmStart").value);
  const kmE = parseFloat(document.getElementById("kmEnd").value);
  const fS  = parseFloat(document.getElementById("fuelStart").value);
  const fE  = parseFloat(document.getElementById("fuelEnd").value);

  const result = document.getElementById("fuelResult");
  if (isNaN(kmS) || isNaN(kmE) || isNaN(fS) || isNaN(fE)) {
    result.innerHTML = "";
    return;
  }

  const km   = parseFloat((kmE - kmS).toFixed(1));
  const fuel = parseFloat((fE - fS).toFixed(1));

  if (km <= 0 || fuel <= 0) {
    result.innerHTML = "";
    return;
  }

  const cons = (fuel / km) * 100;

  result.innerHTML = `
    <div class="fuel-stat"><span>Najeto</span><strong>${km} km</strong></div>
    <div class="fuel-stat"><span>Spotřebováno</span><strong>${fuel.toFixed(1)} l</strong></div>
    <div class="fuel-stat highlight"><span>Spotřeba</span><strong>${cons.toFixed(1)} l/100 km</strong></div>
  `;
}

function render() {
  const sections = calcSections();
  calcSummary(sections);

  if (data.length === 0) {
    document.getElementById("sections").innerHTML = `
      <div class="empty-state">
        <strong>Zatím není žádný úsek</strong>
        Přidejte první úsek pomocí tlačítka výše.
      </div>
    `;
    save();
    return;
  }

  const html = data.map((d, i) => {
    const { waitMin, driveMin, netDriveMin } = sections[i];

    const sectionCard = `
      <article class="section-card">
        <div class="section-header">
          <div class="section-title">
            <span class="section-number">${i + 1}</span>
            <span>Úsek</span>
          </div>
          <button class="remove-button" type="button" onclick="removeSection(${i})" title="Smazat úsek" aria-label="Smazat úsek ${i + 1}">×</button>
        </div>

        <div class="section-body">
          <div class="form-grid">
            <label class="field">
              <span>Datum</span>
              <input type="date" value="${escapeHtml(d.date)}" onchange="update(${i},'date',this.value)">
            </label>
            <label class="field">
              <span>Místo</span>
              <input type="text" value="${escapeHtml(d.place)}" placeholder="Název destinace" onchange="update(${i},'place',this.value)">
            </label>
          </div>

          <div class="time-fields">
            <label class="field">
              <span>Příjezd</span>
              <input type="time" value="${escapeHtml(d.arrival)}" onchange="update(${i},'arrival',this.value)">
            </label>
            <label class="field">
              <span>Odjezd</span>
              <input type="time" value="${escapeHtml(d.departure)}" onchange="update(${i},'departure',this.value)">
            </label>
            <label class="field">
              <span>Nakládka</span>
              <input type="time" value="${escapeHtml(d.load || "00:00")}" onchange="update(${i},'load',this.value)">
            </label>
          </div>

          <div class="metric-row">
            <div class="wait-badge">Čekání<b>${fmt(waitMin)}</b></div>
          </div>
        </div>
      </article>
    `;

    const routeCard = i < data.length - 1 ? `
      <article class="section-card route-card">
        <div class="section-header">
          <div class="section-title">
            <span class="route-mark" aria-hidden="true">↔</span>
            <span>Trasa ${i + 1} -> ${i + 2}</span>
          </div>
        </div>
        <div class="section-body">
          <div class="drive-badge" aria-label="Čistá doba jízdy z úseku ${i + 1} do úseku ${i + 2}: ${fmt(netDriveMin)}">
            <span>Čistá doba jízdy</span>
            <strong>${fmt(netDriveMin)}</strong>
            <small>${fmt(driveMin)} celkem − ${fmt(parseTime(d.break))} pauza</small>
          </div>
          <div class="route-fields">
            <label class="field">
              <span>Bezpečnostní pauza</span>
              <input type="time" value="${escapeHtml(d.break || "00:00")}" onchange="update(${i},'break',this.value)">
            </label>
            <label class="field">
              <span>Km ložené</span>
              <input type="number" inputmode="decimal" value="${escapeHtml(d.kmLoad)}" placeholder="0" onchange="update(${i},'kmLoad',this.value)">
            </label>
            <label class="field">
              <span>Km prázdné</span>
              <input type="number" inputmode="decimal" value="${escapeHtml(d.kmEmpty)}" placeholder="0" onchange="update(${i},'kmEmpty',this.value)">
            </label>
          </div>
        </div>
      </article>
    ` : "";

    return sectionCard + routeCard;
  }).join("");

  document.getElementById("sections").innerHTML = html;
  save();
}

document.addEventListener("input", calcFuel);

render();
loadFuel();  // Načíst uložené hodnoty paliva po renderu
calcFuel();  // Přepočítat výsledek pokud jsou data k dispozici