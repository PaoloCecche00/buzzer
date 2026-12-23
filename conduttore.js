import { $, db, ref, onValue, set, update, remove, classifica, disegnaLista, controllaConnessione, schermoAcceso } from "./comune.js";

let stato = null, statoLetto = false, clic = {}, collegato = false, smettiClic = null, turnoSeguito = null;

function mostra() {
  const lista = classifica(clic);
  const errate = stato?.errate || 0;
  const aperto = !!stato?.aperto;
  const pronto = collegato && statoLetto;

  $("apri").disabled = !pronto || aperto;
  $("errata").disabled = !pronto || !lista[errate];
  $("nuova").disabled = !pronto || (!aperto && !lista.length);

  let testo = "Fai la domanda, poi apri il buzzer";
  if (lista.length) testo = lista[errate] ? "Risponde " + lista[errate].nome : "Nessun altro prenotato";
  else if (aperto) testo = "Buzzer aperto: in attesa…";
  $("messaggio").textContent = testo;
  disegnaLista($("lista"), lista, errate);
}

const nuovoTurno = (aperto) => set(ref(db, "stato"), { turno: "t" + Date.now(), aperto, errate: 0 });

$("apri").addEventListener("click", async () => {
  schermoAcceso();
  if (stato?.turno) await update(ref(db, "stato"), { aperto: true });
  else await nuovoTurno(true);
});
$("errata").addEventListener("click", () => update(ref(db, "stato"), { errate: (stato.errate || 0) + 1 }));
$("nuova").addEventListener("click", async () => {
  const vecchio = stato?.turno;
  await nuovoTurno(false);
  if (vecchio) await remove(ref(db, "clic/" + vecchio));
});

controllaConnessione($("rete"), (ok) => { collegato = ok; mostra(); });

if (db) {
  onValue(ref(db, "giocatori"), (s) => {
    const nomi = Object.values(s.val() || {}).map((g) => g.nome).sort();
    $("collegati").textContent = `Giocatori collegati: ${nomi.length}` + (nomi.length ? " — " + nomi.join(", ") : "");
  });
  onValue(ref(db, "stato"), (s) => {
    stato = s.val(); statoLetto = true;
    const turno = stato?.turno || null;
    if (turno !== turnoSeguito) {
      smettiClic?.();
      turnoSeguito = turno; clic = {};
      if (turno) smettiClic = onValue(ref(db, "clic/" + turno), (c) => { clic = c.val() || {}; mostra(); });
    }
    mostra();
  });
}
mostra();
