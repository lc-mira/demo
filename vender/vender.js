// ─────────────────────────────────────────────────────────────
// Formulario para propietarios que quieren publicar su inmueble.
// Califica la zona con lo definido en config.js (VENDER_CIUDADES y
// VENDER_ZONAS_CALI): solo los inmuebles que el agente puede promover
// llegan a su hoja de Leads (como lead de tipo "Propietario").
// ─────────────────────────────────────────────────────────────

const ZONAS_CALI_TODAS = ["Sur", "Norte", "Oeste", "Oriente", "Centro"];
const $ = (id) => document.getElementById(id);

// ── Config con valores por defecto ──
const V = {
  ciudades: (CONFIG.VENDER_CIUDADES && CONFIG.VENDER_CIUDADES.length ? CONFIG.VENDER_CIUDADES : ["Cali"]),
  zonasCali: CONFIG.VENDER_ZONAS_CALI || [],
  zonaTexto: CONFIG.VENDER_ZONA_TEXTO || "las zonas que atendemos",
  comision: CONFIG.VENDER_COMISION || "3 %",
};
// Solo se pregunta la zona de Cali si el agente atiende parte de Cali (no toda).
V.preguntaZona = V.ciudades.includes("Cali") && V.zonasCali.length > 0 && V.zonasCali.length < ZONAS_CALI_TODAS.length;

// ── Tracking mínimo (mismo patrón que /consulta) ──
function leerCookie(nombre) {
  const m = document.cookie.match(new RegExp("(?:^|; )" + nombre + "=([^;]*)"));
  return m ? decodeURIComponent(m[1]) : "";
}
function guardarClicAnuncio() {
  try {
    const fbclid = new URLSearchParams(window.location.search).get("fbclid");
    if (fbclid) localStorage.setItem("fbclid_info", JSON.stringify({ id: fbclid, ts: Date.now() }));
  } catch (e) { /* sin almacenamiento: no pasa nada */ }
}
function datosParaMeta() {
  let fbc = leerCookie("_fbc");
  if (!fbc) {
    try {
      const info = JSON.parse(localStorage.getItem("fbclid_info") || "null");
      if (info && info.id && Date.now() - info.ts < 90 * 24 * 3600 * 1000) fbc = `fb.1.${info.ts}.${info.id}`;
    } catch (e) { /* ignorar */ }
  }
  return { fbc, fbp: leerCookie("_fbp"), pagina: window.location.href.slice(0, 500), navegador: navigator.userAgent };
}
function initMetaPixelIfConfigured() {
  if (!CONFIG.META_PIXEL_ID || CONFIG.META_PIXEL_ID === "PEGA_AQUI_TU_PIXEL_ID") return;
  /* eslint-disable */
  !function(f,b,e,v,n,t,s)
  {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)}(window, document,'script',
  'https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  fbq("init", CONFIG.META_PIXEL_ID);
  fbq("track", "PageView");
}
// Un propietario NO es un comprador: no se dispara "Lead" (ensuciaría la optimización de los
// anuncios de compradores). Se usan eventos propios que Meta y Google Ads pueden ignorar o usar aparte.
function trackPropietario() {
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: "lead_propietario" });
    if (typeof fbq === "function") fbq("trackCustom", "PropietarioInteresado");
  } catch (e) { /* el tracking nunca rompe el sitio */ }
}

// ── Calificación de zona ──
// "si" = la atendemos · "revisar" = no sabe la zona de Cali, lo mira el agente
// "no" = fuera de zona · "" = todavía faltan datos para saberlo
function calificar() {
  const ciudad = $("v-ciudad").value;
  if (!ciudad) return "";
  if (!V.ciudades.includes(ciudad)) return "no";            // "Otra ciudad"
  if (ciudad === "Cali" && V.preguntaZona) {
    const zona = $("v-zona").value;
    if (!zona) return "";
    if (zona === "no-se") return "revisar";
    return V.zonasCali.includes(zona) ? "si" : "no";
  }
  return "si";
}

function textoFueraDeZona() {
  return `Por ahora solo promovemos inmuebles en ${V.zonaTexto}. Si tu inmueble está en otra zona, con gusto te recomendamos buscar a un asesor de tu sector.`;
}

// ── Formato ──
function soloDigitos(s) { return String(s || "").replace(/\D/g, ""); }
function formatearPrecioInput(el) {
  el.addEventListener("input", () => {
    const d = soloDigitos(el.value);
    el.value = d ? Number(d).toLocaleString("es-CO") : "";
  });
}
function mostrarError(msg) {
  const el = $("v-error");
  el.textContent = msg || "";
  el.hidden = !msg;
}

function actualizarCampos() {
  $("v-zona-wrap").hidden = !(V.preguntaZona && $("v-ciudad").value === "Cali");
  const cal = calificar();
  $("v-fuera").hidden = cal !== "no";
  if (cal === "no") $("v-fuera-txt").textContent = textoFueraDeZona();
  $("v-submit").disabled = cal === "no";
}

function validar() {
  const nombre = $("v-nombre").value.trim();
  const wa = soloDigitos($("v-whatsapp").value);
  if (nombre.length < 2) return "Escribe tu nombre.";
  if (wa.length < 10 || wa.length > 13) return "Escribe un WhatsApp válido (10 dígitos, ej. 3001234567).";
  if (!$("v-tipo").value) return "Selecciona el tipo de inmueble.";
  if (!$("v-ciudad").value) return "Selecciona la ciudad.";
  if (V.preguntaZona && $("v-ciudad").value === "Cali" && !$("v-zona").value) return "Selecciona la zona de Cali.";
  if ($("v-barrio").value.trim().length < 3) return "Escribe el barrio o sector.";
  if (!(Number(soloDigitos($("v-precio").value)) >= 1000000)) return "Escribe el precio al que quieres venderlo (ej. 310.000.000).";
  if (!$("v-consent").checked) { $("v-consent").closest(".vend-check").classList.add("vend-falta"); return "Necesitamos tu autorización para poder contactarte."; }
  return "";
}

function enviar(e) {
  e.preventDefault();
  if ($("v-web").value) return;                       // bot: se ignora sin avisar
  mostrarError("");
  document.querySelector(".vend-check").classList.remove("vend-falta");

  if (calificar() === "no") return actualizarCampos();
  const error = validar();
  if (error) return mostrarError(error);

  const ciudad = $("v-ciudad").value;
  const zona = $("v-zona").value;
  const calificacion = calificar();                   // "si" o "revisar"
  const barrio = $("v-barrio").value.trim();
  const tipo = $("v-tipo").value;
  const precio = Number(soloDigitos($("v-precio").value)).toLocaleString("es-CO");
  const zonaTxt = ciudad === "Cali" && V.preguntaZona && zona && zona !== "no-se" ? ` (${zona})` : "";

  enviarLeadBackend({
    origen: "Catálogo",
    tipoLead: "Propietario",
    operacion: "Vender",
    nombre: $("v-nombre").value.trim(),
    whatsapp: soloDigitos($("v-whatsapp").value),
    inmueble: `${tipo} · ${barrio}, ${ciudad}`,
    presupuesto: precio,                               // en el panel se ve como "Precio esperado"
    zona: `${barrio}, ${ciudad}${zonaTxt}`,
    observaciones: `Autorizó que un agente lo contacte y promueva su inmueble (comisión ${V.comision} solo si se vende con nosotros). Zona: ${calificacion === "si" ? "dentro de la zona" : "por revisar (no sabía la zona de Cali)"}.`,
  });
  trackPropietario();

  $("vender-form").hidden = true;
  $("v-thanks").hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function iniciar() {
  if (CONFIG.VENDER_ACTIVO === false) { window.location.replace("../"); return; }

  $("v-ciudad").innerHTML = '<option value="">Selecciona…</option>' +
    V.ciudades.map((c) => `<option>${c}</option>`).join("") + '<option>Otra ciudad</option>';
  if (V.ciudades.length === 1) $("v-ciudad").value = V.ciudades[0];

  $("v-consent-txt").textContent =
    `Autorizo que un agente inmobiliario me contacte por WhatsApp para evaluar mi inmueble y, si estamos de acuerdo, promoverlo. ` +
    `Entiendo que publicarlo no tiene costo y que solo se cobra una comisión del ${V.comision} si se vende con ustedes. ` +
    `Autorizo el tratamiento de mis datos para este fin.`;

  formatearPrecioInput($("v-precio"));
  ["v-ciudad", "v-zona"].forEach((id) => $(id).addEventListener("change", actualizarCampos));
  $("v-consent").addEventListener("change", () => document.querySelector(".vend-check").classList.remove("vend-falta"));
  $("vender-form").addEventListener("submit", enviar);
  actualizarCampos();
}

guardarClicAnuncio();
initMetaPixelIfConfigured();
iniciar();
