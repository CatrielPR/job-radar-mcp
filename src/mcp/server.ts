import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadJobOffersFromCsv } from "../csv/parser.js";
import { aggregateMarketDemand, draftOutreach, scoreJobOffer } from "../matcher/scorer.js";

const defaultCsvPath = process.env.JOB_RADAR_CSV ?? "C:\\Users\\Catriel\\Desktop\\job-radar\\ofertas.csv";

const server = new McpServer({
  name: "job-radar-mcp",
  version: "1.0.0",
});

server.tool(
  "rank_job_offers",
  "Lee ofertas.csv generado por job-radar, puntúa cada aviso (0-100) contra el perfil del candidato y devuelve el Top N ordenado por ajuste real.",
  {
    csvPath: z.string().optional(),
    limit: z.number().int().min(1).max(50).default(10),
    onlyTier: z.enum(["TOP", "GOOD", "LOW"]).optional(),
  },
  async ({ csvPath, limit, onlyTier }) => {
    const offers = loadJobOffersFromCsv(csvPath ?? defaultCsvPath);
    const ranked = offers
      .map((o) => scoreJobOffer(o))
      .filter((s) => !onlyTier || s.tier === onlyTier)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return {
      content: [{ type: "text", text: JSON.stringify({ totalScanned: offers.length, returned: ranked.length, ranked }, null, 2) }],
    };
  }
);

server.tool(
  "analyze_offer_gap",
  "Analiza en detalle una oferta específica por nombre de empresa o puesto, devolviendo skills coincidentes, brechas y alertas.",
  {
    csvPath: z.string().optional(),
    query: z.string().min(2),
  },
  async ({ csvPath, query }) => {
    const offers = loadJobOffersFromCsv(csvPath ?? defaultCsvPath);
    const q = query.toLowerCase();
    const matches = offers
      .filter((o) => o.empresa.toLowerCase().includes(q) || o.puesto.toLowerCase().includes(q))
      .slice(0, 5)
      .map((o) => scoreJobOffer(o));

    return {
      content: [{ type: "text", text: JSON.stringify({ query, matches }, null, 2) }],
    };
  }
);

server.tool(
  "draft_outreach_message",
  "Redacta un mensaje de postulación corto y personalizado (ES o EN) para una oferta puntual del CSV usando los proyectos reales del candidato.",
  {
    csvPath: z.string().optional(),
    companyOrRole: z.string().min(2),
    lang: z.enum(["es", "en"]).default("es"),
  },
  async ({ csvPath, companyOrRole, lang }) => {
    const offers = loadJobOffersFromCsv(csvPath ?? defaultCsvPath);
    const q = companyOrRole.toLowerCase();
    const found = offers.find((o) => o.empresa.toLowerCase().includes(q) || o.puesto.toLowerCase().includes(q));
    if (!found) {
      return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: `No se encontró oferta para '${companyOrRole}'.` }) }] };
    }
    return {
      content: [{ type: "text", text: JSON.stringify({ ok: true, offer: { empresa: found.empresa, puesto: found.puesto, url: found.url }, ...draftOutreach(found, lang) }, null, 2) }],
    };
  }
);

server.tool(
  "get_market_skill_demand",
  "Agrega todas las ofertas de ofertas.csv para mostrar qué tecnologías son las más demandadas hoy en el mercado filtrado.",
  {
    csvPath: z.string().optional(),
  },
  async ({ csvPath }) => {
    const offers = loadJobOffersFromCsv(csvPath ?? defaultCsvPath);
    const demand = aggregateMarketDemand(offers);
    return {
      content: [{ type: "text", text: JSON.stringify({ totalOffers: offers.length, demand }, null, 2) }],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal job-radar-mcp error:", err);
  process.exit(1);
});
