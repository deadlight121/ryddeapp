let jegErId = null;
let familie = [];
let oppgaver = [];
let maler = [];
let valgtFane = "ledig";

const el = (id) => document.getElementById(id);
const finnPerson = (id) => familie.find((p) => p.id === id);

function trygg(tekst) {
  return String(tekst)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function visTid(tid) {
  const [dato, klokke] = tid.split(" ");
  const [, mnd, dag] = dato.split("-");
  return `${Number(dag)}.${Number(mnd)}. kl. ${klokke.slice(0, 5)}`;
}

// Alle kall til serveren går hit. Får vi 401, er vi ikke innlogget lenger.
async function api(url, valg) {
  const svar = await fetch(url, valg);
  if (svar.status === 401) window.location.href = "login.html";
  return svar;
}

function sendJson(metode, data) {
  return {
    method: metode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

function visMelding(tekst) {
  el("melding").textContent = tekst;
}

// Tegning av siden
function tegnFamilie() {
  el("familieliste").innerHTML = familie
    .map(
      (p) => `
    <li class="person ${p.id === jegErId ? "meg" : ""}">
      <span class="ball" style="background:${p.farge}">${trygg(p.navn[0])}</span>
      <span class="navn">${trygg(p.navn)}</span>
      <span class="poeng">${p.poeng} <small>p</small></span>
    </li>`,
    )
    .join("");
}

function knapperFor(o) {
  if (o.status === "ledig") {
    return `<button class="knapp fylt" data-handling="ta" data-id="${o.id}">Ta den</button>
            <button class="knapp" data-handling="ferdig" data-id="${o.id}">Gjort nå</button>`;
  }
  if (o.status === "tatt" && o.tattAv === jegErId) {
    return `<button class="knapp fylt" data-handling="ferdig" data-id="${o.id}">Ferdig, fint!</button>
            <button class="knapp tekst" data-handling="slipp" data-id="${o.id}">Slipp</button>`;
  }
  return "";
}

function infoFor(o) {
  if (o.status === "tatt") return `Tatt av ${trygg(finnPerson(o.tattAv).navn)}`;
  if (o.status === "ferdig")
    return `Gjort av ${trygg(finnPerson(o.utfortAv).navn)}, ${visTid(o.tid)}`;
  return "Ingen har tatt den ennå";
}

function tegnOppgaver() {
  const liste = oppgaver.filter((o) => o.status === valgtFane);
  if (liste.length === 0) {
    el("oppgaveliste").innerHTML =
      `<p class="tom">Ingen oppgaver her. Nå kan du slappe av.</p>`;
    return;
  }
  el("oppgaveliste").innerHTML = liste
    .map(
      (o) => `
    <article class="kort ${o.status}">
      <div>
        <h3>${trygg(o.tittel)}</h3>
        <p class="info"><span class="status-tekst">${o.status[0].toUpperCase() + o.status.slice(1)}</span>${infoFor(o)}</p>
      </div>
      <div class="handlinger">
        <span class="poeng">${o.poeng} p</span>
        ${knapperFor(o)}
      </div>
    </article>`,
    )
    .join("");
}

function tegnAlt() {
  tegnFamilie();
  tegnOppgaver();
}

// ----- Henting fra serveren -----
async function hentFamilie() {
  const svar = await api("/api/familie");
  familie = await svar.json();
}

async function hentMaler() {
  const svar = await api("/api/maler");
  maler = await svar.json();
}

async function hentOppgaver() {
  const svar = await api("/api/oppgaver");
  oppgaver = await svar.json();
}

async function oppdater() {
  await hentFamilie();
  await hentOppgaver();
  tegnAlt();
}

function velgFane(status) {
  valgtFane = status;
  document
    .querySelectorAll(".fane")
    .forEach((k) => k.classList.toggle("aktiv", k.dataset.status === status));
  tegnOppgaver();
}

document.querySelectorAll(".fane").forEach((knapp) => {
  knapp.addEventListener("click", () => velgFane(knapp.dataset.status));
});

el("oppgaveliste").addEventListener("click", async (e) => {
  const knapp = e.target.closest("button[data-handling]");
  if (!knapp) return;
  knapp.disabled = true;

  const svar = await api(
    `/api/oppgaver/${knapp.dataset.id}/${knapp.dataset.handling}`,
    { method: "PATCH" },
  );
  if (svar.ok) {
    visMelding("");
  } else {
    visMelding((await svar.json()).feil);
  }
  await oppdater();
});

// ----- Dialoger -----
document
  .querySelectorAll("[data-lukk]")
  .forEach((k) =>
    k.addEventListener("click", () => k.closest("dialog").close()),
  );

function fyllMalListe() {
  el("mal").innerHTML =
    `<option value="">Velg en oppgave …</option>` +
    maler
      .map(
        (m) =>
          `<option value="${m.id}">${trygg(m.tittel)} (${m.poeng} p)</option>`,
      )
      .join("") +
    `<option value="egen">Annet – skriv selv</option>`;
}

function velgPoeng(poeng) {
  document.querySelector(`input[name="poeng"][value="${poeng}"]`).checked =
    true;
}

el("apneNy").addEventListener("click", () => {
  fyllMalListe();
  el("tittel").value = "";
  el("egenBoks").hidden = true;
  velgPoeng(1);
  el("nyFeil").textContent = "";
  el("nyDialog").showModal();
  el("mal").focus();
});

el("mal").addEventListener("change", () => {
  const valg = el("mal").value;
  el("egenBoks").hidden = valg !== "egen";
  if (valg === "egen") el("tittel").focus();
  const mal = maler.find((m) => String(m.id) === valg);
  if (mal) velgPoeng(mal.poeng);
});

el("leggTil").addEventListener("click", async () => {
  const valg = el("mal").value;
  const mal = maler.find((m) => String(m.id) === valg);
  const tittel =
    valg === "egen" ? el("tittel").value.trim() : mal ? mal.tittel : "";
  const poeng = Number(
    document.querySelector('input[name="poeng"]:checked').value,
  );

  if (tittel === "") {
    el("nyFeil").textContent =
      valg === "egen"
        ? "Skriv hva som skal gjøres."
        : "Velg en oppgave eller skriv din egen.";
    return;
  }

  const svar = await api("/api/oppgaver", sendJson("POST", { tittel, poeng }));
  if (!svar.ok) {
    el("nyFeil").textContent = (await svar.json()).feil;
    return;
  }
  el("nyDialog").close();
  visMelding("");
  await oppdater();
  velgFane("ledig");
});

el("apneStatistikk").addEventListener("click", async () => {
  await hentFamilie(); // nyeste tall
  const maks = Math.max(...familie.map((p) => p.poeng), 1);
  el("statListe").innerHTML = familie
    .map(
      (p) => `
    <div class="stolperad">
      <div class="topplinje"><span>${trygg(p.navn)}</span><span>${p.poeng} p</span></div>
      <div class="stolpe"><div style="width:${(p.poeng / maks) * 100}%; background:${p.farge}"></div></div>
    </div>`,
    )
    .join("");
  el("statDialog").showModal();
});

// Log ut
el("loggUt").addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "login.html";
});

async function start() {
  const svar = await fetch("/api/me");
  if (svar.status === 401) {
    window.location.href = "login.html";
    return;
  }
  jegErId = (await svar.json()).id;
  await hentMaler();
  await oppdater();
}

start();
