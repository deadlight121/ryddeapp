# Ryddeapp

Webapp der familiemedlemmer logger inn, tar ledige husarbeidsoppgaver (eller gjør dem med en gang) og får poeng. Venstre side viser poeng per person denne måneden.

## Kjøre prosjektet

```
npm install
npm run seed     # lager ryddeapp.db med testdata (sletter eksisterende data)
npm start        # http://localhost:3000
```

## Testbrukere

| Brukernavn | Passord     | Rolle  |
|------------|-------------|--------|
| ola        | passord123  | admin  |
| kari       | passord123  | medlem |
| per        | passord123  | medlem |

Passordene ligger som bcrypt-hash i databasen.


## Databasen

- **bruker** (id PK, navn, brukernavn UNIQUE, passordhash, rolle, farge)
- **oppgave** (id PK, tittel, poeng, status, opprettet_av FK, opprettet_tid, tatt_av FK, tatt_tid, utfort_av FK, utfort_tid)
- **oppgavemal** (id PK, tittel UNIQUE, poeng): vanlige oppgaver i nedtrekkslisten

`oppgave` har tre fremmednøkler til `bruker` (1:N hver): hvem som opprettet, tok og utførte oppgaven.

