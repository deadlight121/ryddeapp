

const Database = require("better-sqlite3");
const bcrypt = require("bcrypt");
const fs = require("fs");
const path = require("path");

const db = new Database(path.join(__dirname, "ryddeapp.db"));
db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));


const leggTilBruker = db.prepare(
  "INSERT INTO bruker (navn, brukernavn, passordhash, rolle, farge) VALUES (?, ?, ?, ?, ?)"
);
const hash = bcrypt.hashSync("passord123", 10); 

leggTilBruker.run("Ola",  "ola",  hash, "admin",  "#A9C4DE");  
leggTilBruker.run("Kari", "kari", hash, "medlem", "#F4D08A");  
leggTilBruker.run("Per",  "per",  hash, "medlem", "#B8D4C6"); 

// Oppgaver
const ledig = db.prepare("INSERT INTO oppgave (tittel, poeng, opprettet_av) VALUES (?, ?, ?)");
ledig.run("Ta ut søppelet", 1, 1);
ledig.run("Støvsuge stua", 3, 1);
ledig.run("Vaske bad", 5, 2);
ledig.run("Vaske vinduer", 10, 1);


db.prepare(
  "INSERT INTO oppgave (tittel, poeng, status, opprettet_av, tatt_av, tatt_tid) VALUES (?, ?, 'tatt', ?, ?, datetime('now', 'localtime', '-1 day'))"
).run("Rydde garasjen", 10, 1, 2);

const ferdig = db.prepare(
  `INSERT INTO oppgave (tittel, poeng, status, opprettet_av, tatt_av, tatt_tid, utfort_av, utfort_tid)
   VALUES (?, ?, 'ferdig', ?, ?, datetime('now', 'localtime', ?), ?, datetime('now', 'localtime', ?))`
);
ferdig.run("Tømme oppvaskmaskinen", 1, 1, 3, "-1 day", 3, "-1 day");
ferdig.run("Vaske gulv i kjøkkenet", 5, 1, 1, "-2 days", 1, "-2 days");
ferdig.run("Handle mat", 5, 2, 2, "-3 days", 2, "-3 days");
ferdig.run("Vaske klær", 3, 1, 3, "-4 days", 3, "-4 days");
ferdig.run("Rydde kjellerboden", 10, 2, 1, "-5 days", 1, "-5 days");

//  Vanlige oppgaver
const leggTilMal = db.prepare("INSERT INTO oppgavemal (tittel, poeng) VALUES (?, ?)");
const maler = [
  ["Ta ut søppelet", 1],
  ["Tømme oppvaskmaskinen", 1],
  ["Dekke på bordet", 1],
  ["Støvsuge stua", 3],
  ["Vaske klær", 3],
  ["Brette klær", 3],
  ["Handle mat", 5],
  ["Vaske bad", 5],
  ["Vaske gulv i kjøkkenet", 5],
  ["Rydde kjøleskapet", 5],
  ["Vaske vinduer", 10],
  ["Rydde garasjen", 10],
];
maler.forEach(([tittel, poeng]) => leggTilMal.run(tittel, poeng));

console.log("Databasen er laget: ryddeapp.db");
