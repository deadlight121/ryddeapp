const skjema = document.getElementById("loginSkjema");
const feil = document.getElementById("feil");

skjema.addEventListener("submit", async (e) => {
  e.preventDefault();    
  feil.textContent = "";

  const brukernavn = document.getElementById("brukernavn").value.trim();
  const passord = document.getElementById("passord").value;

  if (brukernavn === "" || passord === "") {
    feil.textContent = "Fyll inn både brukernavn og passord.";
    return;
  }

  try {
    const svar = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brukernavn, passord }),
    });

    if (svar.ok) {
      window.location.href = "index.html";  
    } else {
      feil.textContent = "Feil brukernavn eller passord. Freya er ikke imponert.";
    }
  } catch (err) {
    feil.textContent = "Får ikke kontakt med serveren. Prøv igjen.";
  }
});
