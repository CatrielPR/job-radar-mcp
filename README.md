# job-radar-mcp — MCP Server para Analizar Ofertas, Brechas y Postulaciones

Servidor **MCP (Model Context Protocol)** open-source en TypeScript que se conecta al archivo `ofertas.csv` generado por [`job-radar`](https://github.com/Fabrizio9898/job-radar) para que cualquier agente de IA (Claude Desktop, Cursor, Antigravity) pueda:

1. **`rank_job_offers`**: puntuar (0–100) y rankear las mejores ofertas del día contra tu stack real, penalizando avisos Senior o incompatibles.
2. **`analyze_offer_gap`**: analizar coincidencias, brechas de skills y alertas para una empresa/puesto específico.
3. **`draft_outreach_message`**: redactar mensajes cortos de postulación (ES/EN) citando tu proyecto más relevante para ese aviso.
4. **`get_market_skill_demand`**: calcular qué tecnologías piden más las ofertas reales del día.

## Cómo correrlo

```bash
npm install
npm run build     # Typecheck estricto
npm test          # Tests unitarios + integración sobre ofertas.csv
npm run demo      # Ejecuta análisis en vivo sobre tu ofertas.csv real
npm run start:mcp # Inicia servidor MCP por stdio
```
