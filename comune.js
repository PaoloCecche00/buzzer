import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getDatabase, ref, onValue, set, update, remove, push, serverTimestamp, onDisconnect, runTransaction }
  from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";
import { firebaseConfig } from "./config.js";

export { ref, onValue, set, update, remove, push, serverTimestamp, onDisconnect, runTransaction };
export const $ = (id) => document.getElementById(id);
export const configurato = !String(firebaseConfig.databaseURL).includes("INCOLLA");
export const db = configurato ? getDatabase(initializeApp(firebaseConfig)) : null;

// Ordine di arrivo: l'ora è quella del server, non quella del telefono.
export function classifica(clic) {
  return Object.entries(clic || {})
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
}

export function disegnaLista(ol, lista, errate, mioId) {
  ol.replaceChildren(...lista.map((c, i) => {
    const li = document.createElement("li");
    const nome = document.createElement("span");
    nome.textContent = c.nome + (c.id === mioId ? " (tu)" : "");
    const info = document.createElement("span");
    const distacco = i === 0 ? "primo" : "+" + ((c.t - lista[0].t) / 1000).toFixed(3).replace(".", ",") + " s";
    info.textContent = i < errate ? "✗ errata" : distacco;
    if (i < errate) li.className = "errata";
    if (i === errate) li.className = "turno";
    li.append(nome, info);
    return li;
  }));
}

export function controllaConnessione(el, alCambio) {
  if (!db) {
    el.textContent = "Firebase non è configurato: compila il file config.js";
    return;
  }
  onValue(ref(db, ".info/connected"), (s) => {
    el.textContent = s.val() ? "● Collegato" : "○ Collegamento in corso…";
    el.classList.toggle("ok", !!s.val());
    alCambio?.(!!s.val());
  });
}

// Tiene acceso lo schermo del telefono, se il browser lo permette.
let blocco = null;
export async function schermoAcceso() {
  try {
    if (!blocco || blocco.released) blocco = await navigator.wakeLock.request("screen");
  } catch {}
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && blocco) schermoAcceso();
});
