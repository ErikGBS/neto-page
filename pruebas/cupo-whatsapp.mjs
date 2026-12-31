// Qué dice el portal del cupo de WhatsApp en cada `wa_status`, en es/en/pt, y
// qué dice la ficha del panel. Usa el código real de app/, con datos simulados.
//
//   node pruebas/cupo-whatsapp.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (f) => fs.readFileSync(new URL("../app/" + f, import.meta.url), "utf8");
const html = read("index.html");
const fn = (name) => {
  const i = html.indexOf(`function ${name}(`);
  assert.ok(i > 0, `no encuentro ${name} en app/index.html`);
  return html.slice(i, html.indexOf("\n}", i) + 2);
};
const { waQuota, bloqueCupo, tr } = new Function(`${read("idiomas.js")}
  const fmtEs = String, dato = (k, v) => k + ": " + v + ";";
  ${fn("waQuota")} ${fn("bloqueCupo")}
  return { waQuota, bloqueCupo, tr: (l, s) => { LANG = l; return t(s); } };`)();

// [caso, respuesta de /billing/plan, frase en es, en, pt, cabecera en es, en, pt]
const CASES = [
  ["trial", { wa_status:"trial", wa_used:2, wa_limit:3 },
    "2 de 3 mensajes de prueba.", "2 of 3 trial messages.", "2 de 3 mensagens de teste.",
    "2 de 3 mensajes de prueba", "2 of 3 trial messages", "2 de 3 mensagens de teste"],
  ["blocked", { wa_status:"blocked", wa_used:3, wa_limit:0 },
    "Tu prueba de WhatsApp terminó.", "Your WhatsApp trial has ended.", "Seu teste do WhatsApp terminou.",
    "Tu prueba de WhatsApp terminó", "Your WhatsApp trial has ended", "Seu teste do WhatsApp terminou"],
  ["pro con tope", { wa_status:"pro", is_pro:true, wa_used:40, wa_limit:100 },
    "40 de 100 mensajes de WhatsApp este mes. Se reinician el 1 del próximo mes.",
    "40 of 100 WhatsApp messages this month. They reset on the 1st of next month.",
    "40 de 100 mensagens de WhatsApp este mês. Reiniciam no dia 1 do próximo mês."],
  ["pro sin tope", { wa_status:"pro", is_pro:true, wa_used:40, wa_limit:0 },
    "40 mensajes de WhatsApp este mes, sin tope.", "40 WhatsApp messages this month, no cap.",
    "40 mensagens de WhatsApp este mês, sem limite."],
  ["unlimited", { wa_status:"unlimited", wa_used:5, wa_limit:0 },
    "5 mensajes de WhatsApp este mes, sin tope.", "5 WhatsApp messages this month, no cap.",
    "5 mensagens de WhatsApp este mês, sem limite.", "", "", ""],
  ["null, usuario nuevo", { wa_status:null, wa_used:0, wa_limit:0 }, "", "", "", "", "", ""],
  ["sin el campo, límite 0", { wa_used:7, wa_limit:0 }, "", "", "", "", "", ""],
  ["sin el campo, con tope", { wa_used:4, wa_limit:10 },
    "4 de 10 mensajes de WhatsApp.", "4 of 10 WhatsApp messages.", "4 de 10 mensagens de WhatsApp.",
    "4 de 10 mensajes", "4 of 10 messages", "4 de 10 mensagens"],
  ["sin el campo, Pro con tope", { is_pro:true, wa_used:4, wa_limit:100 },
    "4 de 100 mensajes de WhatsApp este mes. Se reinician el 1 del próximo mes.",
    "4 of 100 WhatsApp messages this month. They reset on the 1st of next month.",
    "4 de 100 mensagens de WhatsApp este mês. Reiniciam no dia 1 do próximo mês."],
];
for (const [name, plan, ...want] of CASES){
  const q = waQuota(plan);
  const got = [q.text, q.short].flatMap((s) => ["es", "en", "pt"].map((l) => tr(l, s)));
  want.forEach((w, i) => assert.equal(got[i], w, name));
  console.log("ok  portal:", name, "->", got.slice(0, 3).join(" | ") || "(sin frase)");
}

const ends = new Date(Date.now() + 9.5 * 86400000).toISOString();
const PANEL = [
  ["trial", { wa_status:"trial", tope:3, usados_mes:1, en_prueba:true, trial_ends_at:ends, muro:true },
    /La prueba termina en: 10 d/, /Sin tope|Bloqueado/],
  ["blocked", { wa_status:"blocked", tope:null, usados_mes:0, en_prueba:false, muro:true }, /Bloqueado/, /Sin tope/],
  ["blocked dentro de los 30 días", { wa_status:"blocked", tope:3, usados_mes:3, en_prueba:true, trial_ends_at:ends, muro:true },
    /Bloqueado/, /termina en|le quedan|Sin tope/],
  ["pro", { wa_status:"pro", tope:100, usados_mes:9, muro:true }, /100 este mes/, /Sin tope|Bloqueado/],
  ["pro sin tope", { wa_status:"pro", tope:null, usados_mes:9, muro:true }, /Sin tope\./, /apagado|Bloqueado/],
  ["unlimited", { wa_status:"unlimited", tope:null, usados_mes:9, muro:false }, /el cupo está apagado/, /Bloqueado/],
  ["null", { wa_status:null, tope:null, usados_mes:0, muro:true }, /Este mes: 0/, /Sin tope|Bloqueado/],
  ["sin el campo", { tope:null, usados_mes:9, muro:true }, /Este mes: 9/, /Sin tope|Bloqueado|undefined/],
];
for (const [name, q, yes, no] of PANEL){
  const out = bloqueCupo(q);
  assert.match(out, yes, name); assert.doesNotMatch(out, no, name);
  console.log("ok  panel:", name);
}
