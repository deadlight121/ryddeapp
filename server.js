const express = require("express");
const Database = require("better-sqlite3");
const session = require("express-session");
const bcrypt = require("bcrypt");
const path = require("path");

const app = express();
const db = new Database(path.join(__dirname, "ryddeapp.db"));

app.use(express.json());                                     
app.use(express.static(path.join(__dirname, "public")));      

app.use(session({
  secret: process.env.SESSION_SECRET || "bytt-denne-i-ekte-bruk",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", maxAge: 1000 * 60 * 60 * 24 * 7 }, // 7 dager
}));

// stopper alle som ikke er innlogget 
function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ feil: "Du må logge inn" });
  }
  next();
}

//Innlogging
app.post("/api/login", (req, res) => {
  const { brukernavn, passord } = req.body;

  // Validering
  if (typeof brukernavn !== "string" || typeof passord !== "string" || brukernavn === "" || passord === "") {
    return res.status(400).json({ feil: "Fyll inn brukernavn og passord" });
  }

  const bruker = db.prepare("SELECT * FROM bruker WHERE brukernavn = ?").get(brukernavn);

  // Samme feilmelding om brukeren ikke finnes eller passordet er feil,
  // så ingen kan finne ut hvilke brukernavn som er registrert
  if (!bruker || !bcrypt.compareSync(passord, bruker.passordhash)) {
    return res.status(401).json({ feil: "Feil brukernavn eller passord" });
  }

  req.session.userId = bruker.id;   // dette er innlogget
  res.json({ id: bruker.id, navn: bruker.navn });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ ok: true });
  });
});

// Hvem er jeg? Siden bruker denne for å sjekke om man er innlogget
app.get("/api/me", requireLogin, (req, res) => {
  const bruker = db.prepare("SELECT id, navn, rolle FROM bruker WHERE id = ?").get(req.session.userId);
  res.json(bruker);
});

// Familie med poeng for denne måneden
app.get("/api/familie", requireLogin, (req, res) => {
  const familie = db.prepare(`
    SELECT b.id, b.navn, b.farge, COALESCE(SUM(o.poeng), 0) AS poeng
    FROM bruker b
    LEFT JOIN oppgave o ON o.utfort_av = b.id
      AND o.status = 'ferdig'
      AND strftime('%Y-%m', o.utfort_tid) = strftime('%Y-%m', 'now', 'localtime')
    GROUP BY b.id
    ORDER BY b.id`).all();
  res.json(familie);
});

// Vanlige oppgaver til valglisten
app.get("/api/maler", requireLogin, (req, res) => {
  const maler = db.prepare("SELECT id, tittel, poeng FROM oppgavemal ORDER BY poeng, tittel").all();
  res.json(maler);
});

// Hjelpere for oppgaver
const OPPGAVE_SQL = `SELECT id, tittel, poeng, status,
                            tatt_av AS tattAv, utfort_av AS utfortAv, utfort_tid AS tid
                     FROM oppgave`;
const GYLDIGE_POENG = [1, 3, 5, 10];

// Brukes når en UPDATE ikke endret noen rader
function ingenEndring(id, res, melding) {
  const finnes = db.prepare("SELECT id FROM oppgave WHERE id = ?").get(id);
  if (!finnes) return res.status(404).json({ feil: "Fant ikke oppgaven" });
  return res.status(409).json({ feil: melding });
}

// Henter og sjekker :id fra adressen
function hentId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ feil: "Ugyldig id" });
    return null;
  }
  return id;
}


app.get("/api/oppgaver", requireLogin, (req, res) => {
  const gyldige = ["ledig", "tatt", "ferdig"];
  const status = req.query.status;

  // Validering på serversiden: ugyldig status gir feilmelding
  if (status !== undefined && !gyldige.includes(status)) {
    return res.status(400).json({ feil: "Ugyldig status" });
  }


  const sql = OPPGAVE_SQL;
  const oppgaver = status
    ? db.prepare(sql + " WHERE status = ? ORDER BY id DESC").all(status)
    : db.prepare(sql + " ORDER BY id DESC").all();

  res.json(oppgaver);
});

// Ny oppgave
app.post("/api/oppgaver", requireLogin, (req, res) => {
  const tittel = typeof req.body.tittel === "string" ? req.body.tittel.trim() : "";
  const poeng = Number(req.body.poeng);

  if (tittel === "" || tittel.length > 60) {
    return res.status(400).json({ feil: "Skriv en tittel på 1–60 tegn" });
  }
  if (!GYLDIGE_POENG.includes(poeng)) {
    return res.status(400).json({ feil: "Poeng må være 1, 3, 5 eller 10" });
  }

  // opprettet_av tas fra sesjonen, aldri fra det nettleseren sender
  const resultat = db.prepare(
    "INSERT INTO oppgave (tittel, poeng, opprettet_av) VALUES (?, ?, ?)"
  ).run(tittel, poeng, req.session.userId);

  const ny = db.prepare(OPPGAVE_SQL + " WHERE id = ?").get(resultat.lastInsertRowid);
  res.status(201).json(ny);
});

app.patch("/api/oppgaver/:id/ta", requireLogin, (req, res) => {
  const id = hentId(req, res);
  if (id === null) return;

  const r = db.prepare(
    `UPDATE oppgave
     SET status = 'tatt', tatt_av = ?, tatt_tid = datetime('now', 'localtime')
     WHERE id = ? AND status = 'ledig'`
  ).run(req.session.userId, id);

  if (r.changes === 0) return ingenEndring(id, res, "Noen andre tok den først");
  res.json({ ok: true });
});

// Slipp
app.patch("/api/oppgaver/:id/slipp", requireLogin, (req, res) => {
  const id = hentId(req, res);
  if (id === null) return;

  const r = db.prepare(
    `UPDATE oppgave
     SET status = 'ledig', tatt_av = NULL, tatt_tid = NULL
     WHERE id = ? AND status = 'tatt' AND tatt_av = ?`
  ).run(id, req.session.userId);

  if (r.changes === 0) return ingenEndring(id, res, "Du kan bare slippe oppgaver du selv har tatt");
  res.json({ ok: true });
});

// Ferdig
app.patch("/api/oppgaver/:id/ferdig", requireLogin, (req, res) => {
  const id = hentId(req, res);
  if (id === null) return;
  const bruker = req.session.userId;

  const r = db.prepare(
    `UPDATE oppgave
     SET status = 'ferdig',
         tatt_av = COALESCE(tatt_av, ?),
         tatt_tid = COALESCE(tatt_tid, datetime('now', 'localtime')),
         utfort_av = ?,
         utfort_tid = datetime('now', 'localtime')
     WHERE id = ? AND (status = 'ledig' OR (status = 'tatt' AND tatt_av = ?))`
  ).run(bruker, bruker, id, bruker);

  if (r.changes === 0) return ingenEndring(id, res, "Du kan ikke fullføre denne oppgaven");
  res.json({ ok: true });
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Server kjører på http://localhost:${PORT}`));
