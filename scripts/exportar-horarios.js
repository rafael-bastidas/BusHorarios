// Genera horarios.json (el «endpoint» que lee Nova) a partir de schedule-data.js, la única fuente de los horarios.
//   npm run exportar   → escribe horarios.json
//   npm test           → falla si horarios.json no está al día con schedule-data.js
// Al cambiar schedule-data.js: npm run exportar y commitear los dos ficheros.
const fs = require("fs");
const path = require("path");

const RAIZ = path.join(__dirname, "..");
const { SCHEDULE_DATA, HOLIDAYS_2026_2027 } = require(path.join(RAIZ, "schedule-data.js"));

/** Los viajes que no se pueden usar (una hora por parada, bien formadas y en orden). Esos no se exportan: mejor
 * que Nova no conteste a que dé una hora en la parada equivocada. Hay que corregirlos en schedule-data.js. */
function problemas(viaje, paradas) {
  if (viaje.times.length !== paradas.length) return `${viaje.times.length} horas para ${paradas.length} paradas`;
  const horas = viaje.times.filter(Boolean);
  if (horas.some((h) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(h))) return "hora mal formada";
  if (horas.some((h, j) => j && h < horas[j - 1])) return "horas desordenadas";
  return null;
}

const excluidos = [];
const rutas = SCHEDULE_DATA.map((r) => {
  const limpiar = (viajes, paradas, sentido) => viajes.filter((v, i) => {
    const p = problemas(v, paradas);
    if (p) excluidos.push(`${r.id} ${sentido} viaje ${i + 1} (${v.days.join("")}, sale ${v.times[0]}): ${p}`);
    return !p;
  });
  return { ...r, runsTo: limpiar(r.runsTo, r.stopsTo, "ida"), runsFrom: limpiar(r.runsFrom, r.stopsFrom, "vuelta") };
});
if (excluidos.length) console.warn("Aviso: viajes que no se exportan hasta corregirlos:\n  " + excluidos.join("\n  "));
const datos = { version: 1, linea: "T14", festivos: HOLIDAYS_2026_2027, rutas, excluidos };
const texto = JSON.stringify(datos, null, 1) + "\n";
const destino = path.join(RAIZ, "horarios.json");

if (process.argv.includes("--comprobar")) {
  const actual = fs.existsSync(destino) ? fs.readFileSync(destino, "utf8").replace(/\r\n/g, "\n") : "";
  if (actual !== texto) {
    console.error("horarios.json no está al día: ejecuta «npm run exportar» y commitéalo.");
    process.exit(1);
  }
  console.log(`horarios.json al día (${SCHEDULE_DATA.length} rutas).`);
} else {
  fs.writeFileSync(destino, texto);
  console.log(`horarios.json escrito (${SCHEDULE_DATA.length} rutas, ${HOLIDAYS_2026_2027.length} festivos).`);
}
