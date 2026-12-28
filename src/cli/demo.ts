import fs from "node:fs";
import { loadJobOffersFromCsv } from "../csv/parser.js";
import { aggregateMarketDemand, draftOutreach, scoreJobOffer } from "../matcher/scorer.js";

const csvPath = process.env.JOB_RADAR_CSV ?? "C:\\Users\\Catriel\\Desktop\\job-radar\\ofertas.csv";

if (!fs.existsSync(csvPath)) {
  console.error(`CSV no encontrado en ${csvPath}`);
  process.exit(1);
}

const offers = loadJobOffersFromCsv(csvPath);
const ranked = offers.map((o) => ({ offer: o, scored: scoreJobOffer(o) })).sort((a, b) => b.scored.score - a.scored.score);

console.log(`=== JOB-RADAR MCP DEMO (${offers.length} ofertas reales analizadas) ===\n`);
console.log("TOP 5 MATCHES PARA CATRIEL:");
for (const item of ranked.slice(0, 5)) {
  console.log(`  [${item.scored.score}/100 - ${item.scored.tier}] ${item.scored.empresa} | ${item.scored.puesto}`);
  console.log(`    Match: ${item.scored.matchedSkills.join(", ") || "-"} | Gaps: ${item.scored.missingGaps.join(", ") || "Ninguno"}`);
}

console.log("\nDEMANDA DE SKILLS EN LAS OFERTAS DE HOY:");
for (const d of aggregateMarketDemand(offers).slice(0, 8)) {
  console.log(`  - ${d.skill.padEnd(24)} : ${d.mentions} ofertas (${d.pctOfOffers}%)`);
}

if (ranked[0]) {
  const pitch = draftOutreach(ranked[0].offer, "es");
  console.log("\nEJEMPLO DE PITCH GENERADO PARA EL #1:");
  console.log(`Asunto: ${pitch.subject}\n${pitch.message}`);
}
