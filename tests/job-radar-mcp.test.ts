import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { loadJobOffersFromCsv, parseCsvRows, resolveSafeCsvPath, sanitizeHttpUrl } from "../src/csv/parser.js";
import { aggregateMarketDemand, draftOutreach, scoreJobOffer } from "../src/matcher/scorer.js";

test("RFC-4180 CSV parser handles quoted commas and escaped quotes", () => {
  const sample = 'a,b,c\n"hello, world","quoted ""text""",plain\n';
  const rows = parseCsvRows(sample);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1], ["hello, world", 'quoted "text"', "plain"]);
});

test("Scorer ranks junior TypeScript/NestJS/AI role as TOP and penalizes Senior/language mismatch", () => {
  const ideal = scoreJobOffer({
    fecha: "2026-12-28",
    fuente: "Himalayas",
    empresa: "Acme",
    puesto: "Junior Full-Stack Engineer (TypeScript, Next.js, AI)",
    ubicacion: "Argentina",
    modalidad: "Remoto",
    url: "https://example.com/1",
    estado: "nueva",
    contacto: "",
    notas: "Stack: TypeScript, Node.js, Next.js, NestJS, PostgreSQL, Prisma, Docker, LLM agents.",
    ajuste: "alto",
    fecha_publicacion: "2026-12-28",
  });
  assert.equal(ideal.tier, "TOP");
  assert.ok(ideal.score >= 70);
  assert.equal(ideal.juniorFriendly, true);

  const mismatch = scoreJobOffer({
    fecha: "2026-12-28",
    fuente: "Himalayas",
    empresa: "Other",
    puesto: "Senior Customer Engineer (Dutch speaking)",
    ubicacion: "Argentina",
    modalidad: "Remoto",
    url: "https://example.com/2",
    estado: "nueva",
    contacto: "",
    notas: "Must speak Dutch fluently.",
    ajuste: "bajo",
    fecha_publicacion: "2026-12-28",
  });
  assert.equal(mismatch.tier, "LOW");
  assert.ok(mismatch.redFlags.length >= 2);
});

test("Outreach generator picks relevant project and formats ES and EN messages", () => {
  const offer = {
    fecha: "2026-12-28",
    fuente: "Himalayas",
    empresa: "Productiv",
    puesto: "Backend NestJS Developer",
    ubicacion: "LATAM",
    modalidad: "Remoto",
    url: "https://example.com/3",
    estado: "nueva",
    contacto: "",
    notas: "NestJS, TypeScript, MySQL, automated tests.",
    ajuste: "alto",
    fecha_publicacion: "2026-12-28",
  };
  const es = draftOutreach(offer, "es");
  const en = draftOutreach(offer, "en");
  assert.ok(es.message.includes("BuySellCycle"));
  assert.ok(en.message.includes("BuySellCycle"));
  assert.ok(es.message.includes("Productiv"));
  assert.ok(es.subject.includes("Backend NestJS Developer"));
});

test("Security: resolveSafeCsvPath blocks traversal and non-CSV files", () => {
  assert.throws(() => resolveSafeCsvPath("../Marga/.env", "C:\\Users\\Catriel\\Desktop\\job-radar"));
  assert.throws(() => resolveSafeCsvPath("secret.env", "C:\\Users\\Catriel\\Desktop\\job-radar"));
  const ok = resolveSafeCsvPath("ofertas.csv", "C:\\Users\\Catriel\\Desktop\\job-radar");
  assert.ok(ok.endsWith("ofertas.csv"));
});

test("Security: sanitizeHttpUrl allows http/https and blocks javascript/data URIs", () => {
  assert.equal(sanitizeHttpUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeHttpUrl("data:text/html,<script>alert(1)</script>"), "");
  assert.equal(sanitizeHttpUrl("https://example.com/job/1"), "https://example.com/job/1");
});

test("Integration test with real job-radar ofertas.csv when present", () => {
  const realCsv = "C:\\Users\\Catriel\\Desktop\\job-radar\\ofertas.csv";
  if (!fs.existsSync(realCsv)) return;
  const offers = loadJobOffersFromCsv(realCsv);
  assert.ok(offers.length > 0);
  const demand = aggregateMarketDemand(offers);
  assert.ok(demand.length > 0);
});
