// Comprobación de la Liturgia de las Horas: recorre todos los días de 2026 a 2045, con todas las opciones
// de memoria libre, y avisa de errores, huecos («undefined», pasos vacíos) o datos que faltan.
// Uso: node src/check_horas.js [añoInicial] [añoFinal]
const fs = require('fs'); process.chdir(__dirname);
const Lit = require('./liturgia.js'), H = require('./horas.js');
const D = JSON.parse(fs.readFileSync('data.json', 'utf8')), C = JSON.parse(fs.readFileSync('commons.json', 'utf8'));
const sant = D.SANTORAL.map(a => ({ id: a[0], m: a[1], d: a[2], rank: a[3], color: a[4], name: a[5] }));
const Cal = Lit.create(sant, Lit.CFG_ES), Ho = H.create(Cal, Lit, sant, C);
const y0 = +(process.argv[2] || 2026), y1 = +(process.argv[3] || 2045);
let days = 0, offices = 0, problems = [];
const stats = { teDeum: 0, commem: 0, types: {} };
for (let n = Lit.dn(y0, 1, 1); n <= Lit.dn(y1, 12, 31); n++) {
  days++;
  const base = Ho.forDay(n, null, 10);
  const choices = [null].concat(base.options.filter(o => o.id !== 'feria').map(o => o.id));
  for (const ch of choices) {
    let r;
    try { r = Ho.forDay(n, ch, 10); } catch (e) { problems.push(Lit.ymd(n).join('-') + ' ' + ch + ': ' + e.message); continue; }
    for (const h of ['oficio', 'laudes', 'visperas', 'completas']) {
      const x = r[h]; offices++;
      const where = Lit.ymd(n).join('-') + ' ' + (ch || '') + ' [' + h + ']';
      const txt = JSON.stringify(x);
      if (/undefined|null\.|NaN/.test(txt)) problems.push(where + ': texto con undefined/NaN');
      if (!x.office || !x.tomo || !x.ordinario || !x.marks.length) problems.push(where + ': falta office/tomo/ordinario/cintas');
      x.steps.forEach(s => { if (!s.src && !s.text && !(s.refs && s.refs.length)) problems.push(where + ': paso vacío ' + s.part); });
      if (h === 'oficio') {
        const parts = x.steps.map(s => s.part);
        if (x.ordinario.indexOf('Te Deum') >= 0) stats.teDeum++;
        if (parts.indexOf('Conmemoración') >= 0) stats.commem++;
        const sal = x.steps.find(s => s.part === 'Salmodia');
        if (sal && !(sal.refs && sal.refs.length === 3) && !/Salmos /.test(sal.text)) problems.push(where + ': salmodia sin salmos ni procedencia');
        if (parts.indexOf('Oración') < 0) problems.push(where + ': sin oración');
        if (parts.indexOf('Lecturas de la Vigilia') < 0 && (parts.indexOf('Primera lectura') < 0 || parts.indexOf('Segunda lectura') < 0)) problems.push(where + ': faltan lecturas');
        stats.types[x.office.split(' ')[0]] = (stats.types[x.office.split(' ')[0]] || 0) + 1;
      }
    }
  }
}
console.log('Días:', days, '· oficios revisados:', offices, '· Oficio de lectura con Te Deum:', stats.teDeum, '· con conmemoración:', stats.commem);
if (problems.length) { console.log(problems.length + ' problemas:'); console.log(problems.slice(0, 40).join('\n')); process.exitCode = 1; }
else console.log('Sin errores ni huecos.');
