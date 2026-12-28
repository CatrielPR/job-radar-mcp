import { JobOffer, sanitizeHttpUrl } from "../csv/parser.js";

export interface CandidateProfile {
  name: string;
  roleTitle: string;
  portfolioUrl: string;
  githubUrl: string;
  coreSkills: Array<{ label: string; regex: RegExp; weight: number }>;
  gapSkills: Array<{ label: string; regex: RegExp }>;
  projects: Array<{ name: string; summaryEs: string; summaryEn: string; keywords: RegExp }>;
}

export const DEFAULT_CATRIEL_PROFILE: CandidateProfile = {
  name: "Catriel Hubeli",
  roleTitle: "Full-Stack / Backend Developer (TypeScript, Node.js, Next.js, NestJS, C#/.NET, SQL)",
  portfolioUrl: "https://margastudio.com.ar",
  githubUrl: "https://github.com/CatrielPR",
  coreSkills: [
    { label: "TypeScript", regex: /\btypescript\b/i, weight: 15 },
    { label: "Node.js", regex: /\bnode(?:\.?js)?\b/i, weight: 14 },
    { label: "Next.js", regex: /\bnext(?:\.?js)?\b/i, weight: 14 },
    { label: "NestJS", regex: /\bnestjs\b/i, weight: 15 },
    { label: "React", regex: /\breact\b(?!\s*native)/i, weight: 12 },
    { label: "PostgreSQL / SQL", regex: /\b(postgres(?:ql)?|mysql|mariadb|sql\s*server|\bsql\b)\b/i, weight: 12 },
    { label: "Prisma / ORM", regex: /\b(prisma|entity\s*framework)\b/i, weight: 10 },
    { label: "C# / .NET", regex: /\b(c#|asp\.?net|\.net)\b/i, weight: 14 },
    { label: "Docker", regex: /\bdocker\b/i, weight: 8 },
    { label: "AI / LLM / Agents / MCP", regex: /\b(ai|llm|agent(?:ic)?|mcp|rag|automation|automatizaci[oó]n)\b/i, weight: 14 },
    { label: "Testing", regex: /\b(test(?:ing|s)?|unit\s*test|e2e)\b/i, weight: 8 },
  ],
  gapSkills: [
    { label: "Python", regex: /\bpython\b/i },
    { label: "AWS", regex: /\baws\b/i },
    { label: "Kubernetes", regex: /\b(kubernetes|k8s)\b/i },
    { label: "Go", regex: /\b(golang|\bgo\b)\b/i },
    { label: "Java", regex: /\bjava\b(?!script)/i },
    { label: "Ruby / Rails", regex: /\b(ruby|rails)\b/i },
  ],
  projects: [
    {
      name: "Marga Studio",
      summaryEs: "Marga Studio (margastudio.com.ar), un SaaS multi-tenant en producción con Next.js, TypeScript, Prisma, PostgreSQL, bot de WhatsApp e IA",
      summaryEn: "Marga Studio (margastudio.com.ar), a production multi-tenant SaaS built with Next.js, TypeScript, Prisma, PostgreSQL, WhatsApp bot, and AI",
      keywords: /\b(next|react|postgres|prisma|saas|multi.?tenant|ai|llm|agent|whatsapp)\b/i,
    },
    {
      name: "BuySellCycle",
      summaryEs: "BuySellCycle, una API REST comercial en NestJS + Prisma + MySQL con 38 pruebas automatizadas de backend",
      summaryEn: "BuySellCycle, a commercial NestJS + Prisma + MySQL REST API with 38 automated backend tests",
      keywords: /\b(nestjs|node|mysql|mariadb|backend|api|test)\b/i,
    },
  ],
};

export interface ScoredOffer {
  empresa: string;
  puesto: string;
  ubicacion: string;
  url: string;
  score: number; // 0-100
  tier: "TOP" | "GOOD" | "LOW";
  matchedSkills: string[];
  missingGaps: string[];
  juniorFriendly: boolean;
  redFlags: string[];
}

export function scoreJobOffer(offer: JobOffer, profile: CandidateProfile = DEFAULT_CATRIEL_PROFILE): ScoredOffer {
  const haystack = `${offer.puesto} ${offer.notas}`;
  const matchedSkills: string[] = [];
  let rawScore = 0;

  for (const skill of profile.coreSkills) {
    if (skill.regex.test(haystack)) {
      matchedSkills.push(skill.label);
      rawScore += skill.weight;
    }
  }

  const missingGaps = profile.gapSkills.filter((g) => g.regex.test(haystack)).map((g) => g.label);
  const juniorFriendly = /\b(junior|jr\.?|trainee|new\s*grad|entry|ssr|pleno)\b/i.test(offer.puesto);
  if (juniorFriendly) rawScore += 15;

  const redFlags: string[] = [];
  if (/\b(senior|sênior|sr\.?|staff|principal|founding|5\+\s*years|7\+\s*years)\b/i.test(offer.puesto)) {
    redFlags.push("Seniority alto en el título");
    rawScore -= 25;
  }
  if (/\b(dutch|arabic|german|french)\s+speaking\b/i.test(offer.puesto)) {
    redFlags.push("Requiere idioma no compatible");
    rawScore -= 40;
  }

  const score = Math.max(0, Math.min(100, rawScore));
  const tier = score >= 55 ? "TOP" : score >= 30 ? "GOOD" : "LOW";

  return {
    empresa: offer.empresa,
    puesto: offer.puesto,
    ubicacion: offer.ubicacion,
    url: sanitizeHttpUrl(offer.url),
    score,
    tier,
    matchedSkills,
    missingGaps,
    juniorFriendly,
    redFlags,
  };
}

export function draftOutreach(offer: JobOffer, lang: "es" | "en", profile: CandidateProfile = DEFAULT_CATRIEL_PROFILE) {
  const scored = scoreJobOffer(offer, profile);
  const haystack = `${offer.puesto} ${offer.notas}`;
  const bestProject =
    profile.projects.find((p) => p.keywords.test(haystack)) ?? profile.projects[0];
  const topStack = scored.matchedSkills.slice(0, 4).join(", ") || "TypeScript, Node.js y SQL";

  if (lang === "en") {
    return {
      subject: `Application: ${offer.puesto} — ${profile.name}`,
      message: `Hi! I saw the ${offer.puesto} opening at ${offer.empresa}. My core stack includes ${topStack}, and recently I shipped ${bestProject.summaryEn}. I'm 2 courses away from graduating in Software Development (UTN) and ready to contribute from day one.\n\nLive product: ${profile.portfolioUrl}\nGitHub: ${profile.githubUrl}`,
      score: scored.score,
      matchedSkills: scored.matchedSkills,
      missingGaps: scored.missingGaps,
    };
  }

  return {
    subject: `Postulación: ${offer.puesto} — ${profile.name}`,
    message: `Hola, vi la búsqueda de ${offer.puesto} en ${offer.empresa}. Trabajo con ${topStack} y recientemente llevé a producción ${bestProject.summaryEs}. Estoy a 2 materias de egresar de la Tecnicatura Universitaria en Programación (UTN) y busco sumarme a un equipo donde aportar desde el día uno.\n\nDemo en producción: ${profile.portfolioUrl}\nGitHub: ${profile.githubUrl}`,
    score: scored.score,
    matchedSkills: scored.matchedSkills,
    missingGaps: scored.missingGaps,
  };
}

export function aggregateMarketDemand(offers: JobOffer[], profile: CandidateProfile = DEFAULT_CATRIEL_PROFILE) {
  const counts = new Map<string, number>();
  const allTrackers = [...profile.coreSkills, ...profile.gapSkills];

  for (const offer of offers) {
    const haystack = `${offer.puesto} ${offer.notas}`;
    for (const s of allTrackers) {
      if (s.regex.test(haystack)) {
        counts.set(s.label, (counts.get(s.label) ?? 0) + 1);
      }
    }
  }

  return [...counts.entries()]
    .map(([skill, mentions]) => ({
      skill,
      mentions,
      pctOfOffers: offers.length > 0 ? Number(((mentions / offers.length) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.mentions - a.mentions);
}
