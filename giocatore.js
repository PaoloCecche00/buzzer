import { $, db, ref, onValue, set, remove, serverTimestamp, onDisconnect,
  classifica, disegnaLista, controllaConnessione, schermoAcceso } from "./comune.js";

// Nome e codice restano salvati nel telefono: ricaricando la pagina non si perde nulla.
const leggi = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const salva = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

let mioId = leggi("buzzer-id");
if (!mioId) { mioId = Math.random().toString(36).slice(2, 12); salva("buzzer-id", mioId); }
let nome = (leggi("buzzer-nome") || "").trim();

let stato = null, statoLetto = false, clic = {}, clicLetti = false;
let collegato = false, invio = false, errore = "", smettiClic = null;

function mostra() {
  $("entra").hidden = !!nome;
  $("gioco").hidden = !nome;
  $("chi").textContent = nome;
  if (!nome) return;

  const lista = classifica(clic);
  const errate = stato?.errate || 0;
  const posto = lista.findIndex((c) => c.id === mioId);
  const pronto = collegato && statoLetto && clicLetti && !!stato?.aperto && posto < 0 && !invio;

  $("buzzer").disabled = !pronto;
  $("buzzer").textContent = pronto ? "PREMI!" : posto >= 0 || invio ? "PREMUTO" : "ASPETTA";

  let testo = "Aspetta la domanda…";
  if (!collegato) testo = "Connessione persa…";
  else if (invio) testo = "Invio…";
  else if (lista.length) {
    const tocca = lista[errate];
    if (!tocca) testo = "Nessun altro prenotato";
    else if (tocca.id === mioId) testo = "🎉 Tocca a te!";
    else testo = "Risponde " + tocca.nome;
    if (posto > errate) testo += " · tu sei " + (posto + 1) + "°";
    if (posto >= 0 && posto < errate) testo += " · risposta errata";
  } else if (stato?.aperto) testo = "Via!";
  $("messaggio").textContent = errore || testo;

  // Finché il mio clic non è confermato dal server, non mostro la classifica.
  disegnaLista($("lista"), invio ? [] : lista, errate, mioId);
}

// Suono del buzzer, generato dal telefono (nessun file audio da caricare).
let audio = null;
function preparaAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== "running") audio.resume();
  } catch {}
}
function suona() {
  preparaAudio();
  if (!audio) return;
  const inizio = audio.currentTime, volume = audio.createGain();
  volume.gain.setValueAtTime(0.35, inizio);
  volume.gain.setValueAtTime(0.35, inizio + 0.35);
  volume.gain.exponentialRampToValueAtTime(0.001, inizio + 0.5);
  volume.connect(audio.destination);
  for (const frequenza of [160, 203]) {
    const nota = audio.createOscillator();
    nota.type = "sawtooth";
    nota.frequency.value = frequenza;
    nota.connect(volume);
    nota.start(inizio);
    nota.stop(inizio + 0.5);
  }
}
// I telefoni attivano l'audio solo dopo un tocco: lo preparo al primo.
for (const evento of ["touchend", "pointerup", "keydown"]) document.addEventListener(evento, preparaAudio);

async function premi() {
  if ($("buzzer").disabled || invio) return;
  const turno = stato.turno;
  invio = true; errore = ""; mostra();
  navigator.vibrate?.(60);
  suona();
  try {
    await set(ref(db, `clic/${turno}/${mioId}`), { nome, t: serverTimestamp() });
  } catch {
    errore = "Clic non accettato";
  }
  invio = false; mostra();
}

function presenza() {
  if (!db || !nome || !collegato) return;
  const r = ref(db, "giocatori/" + mioId);
  onDisconnect(r).remove();
  set(r, { nome });
}

// pointerdown: il clic parte appena il dito tocca lo schermo.
$("buzzer").addEventListener("pointerdown", (e) => { e.preventDefault(); schermoAcceso(); premi(); });
$("buzzer").addEventListener("click", premi); // tastiera

$("entra").addEventListener("submit", (e) => {
  e.preventDefault();
  nome = $("nome").value.trim().slice(0, 20);
  if (!nome) return;
  salva("buzzer-nome", nome);
  schermoAcceso(); presenza(); mostra();
});
$("cambia").addEventListener("click", () => {
  if (db) remove(ref(db, "giocatori/" + mioId));
  $("nome").value = nome; nome = ""; salva("buzzer-nome", ""); mostra();
});

controllaConnessione($("rete"), (ok) => { collegato = ok; presenza(); mostra(); });

if (db) {
  let turnoSeguito = null;
  onValue(ref(db, "stato"), (s) => {
    stato = s.val(); statoLetto = true;
    const turno = stato?.turno || null;
    if (turno !== turnoSeguito) {
      smettiClic?.();
      turnoSeguito = turno; clic = {}; clicLetti = false; errore = "";
      if (turno) smettiClic = onValue(ref(db, "clic/" + turno), (c) => { clic = c.val() || {}; clicLetti = true; mostra(); });
    }
    mostra();
  });
}
mostra();
