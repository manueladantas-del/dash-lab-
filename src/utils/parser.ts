import Papa from "papaparse";
import { SurveyResponse, MetricSummary } from "../types";

export function normalizeLab(lab: string): string {
  if (!lab) return "Não informado";
  let norm = lab.trim().toLowerCase();
  
  // Strip general negative responses
  if (
    norm === "." || 
    norm === "-" || 
    norm === "não lembro" || 
    norm === "não vou em nenhum" || 
    norm === "nenhum" ||
    norm.includes("não sei") ||
    norm.includes("não tenho")
  ) {
    return "Nenhum / Não lembra";
  }

  if (norm.includes("dna") || norm.includes("d.n.a")) return "DNA Center";
  if (norm.includes("hemolab")) return "Hemolab";
  if (norm.includes("prime") || norm.includes("potengi")) return "Lab Prime Potengi";
  if (norm.includes("fleming") || norm.includes("fleimming") || norm.includes("flamer")) return "Alexander Fleming";
  if (norm.includes("unimed")) return "Unimed (Próprio)";
  if (norm.includes("patologia") || norm.includes("patología")) return "Centro de Patologia";
  if (norm.includes("oitava rosado")) return "Oitava Rosado";
  if (norm.includes("hapvida") || norm.includes("hap vida") || norm.includes("do próprio plano")) return "Hapvida";
  if (norm.includes("vitalab")) return "Vitalab";
  if (norm.includes("rosado")) return "Tercio Rosado";

  // Retain capital letters for short words, otherwise make Title Case
  return lab.trim().split(" ").map(w => {
    if (w.toUpperCase() === "DNA" || w.toUpperCase() === "LAB") return w.toUpperCase();
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(" ");
}

export function normalizeInsurance(plan: string): string {
  if (!plan) return "Particular (Sem Plano)";
  let norm = plan.trim().toLowerCase();
  if (norm === "" || norm === "-" || norm === "." || norm === "não" || norm === "nenhum") return "Particular (Sem Plano)";
  if (norm.includes("unimed")) return "Unimed";
  if (norm.includes("cassi")) return "CASSI";
  if (norm.includes("amil")) return "Amil";
  if (norm.includes("bradesco")) return "Bradesco Saúde";
  if (norm.includes("sul") && norm.includes("ame")) return "SulAmérica";
  if (norm.includes("petrobras") || norm.includes("petrobrás")) return "Petrobras Saúde";
  if (norm.includes("humana")) return "Humana Saúde";
  if (norm.includes("geap")) return "GEAP";
  if (norm.includes("hapvida")) return "Hapvida";
  if (norm.includes("assefaz")) return "Assefaz";
  if (norm.includes("viver")) return "Viver Saúde";
  if (norm.includes("total")) return "Total Saúde";
  if (norm.includes("planassiste")) return "Planassiste";
  
  return plan.trim().split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}

export function normalizeRegion(region: string): string {
  if (!region) return "Não informado";
  let norm = region.trim().toLowerCase();
  if (norm.includes("parnamirim")) return "Parnamirim";
  if (norm.includes("grande natal")) return "Grande Natal";
  if (norm.includes("zona sul")) return "Zona Sul";
  if (norm.includes("zona leste")) return "Zona Leste";
  if (norm.includes("zona oeste")) return "Zona Oeste";
  if (norm.includes("zona norte")) return "Zona Norte";
  if (norm.includes("são paulo") || norm.includes("potengi")) return "São Paulo do Potengi";

  return region.trim().split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}

export function normalizeFrequency(freq: string): string {
  if (!freq) return "Não especificado";
  let norm = freq.trim().toLowerCase();
  if (norm.includes("quase nunca")) return "Quase nunca";
  if (norm.includes("1 vez") || norm.includes("uma vez")) return "1 vez por ano";
  if (norm.includes("2 vezes")) return "2 vezes por ano";
  if (norm.includes("3 a 4")) return "3 a 4 vezes por ano";
  if (norm.includes("5 vezes")) return "5 vezes ou mais";
  return freq.trim();
}

export function parseCSVToSurveyResponses(csvText: string): SurveyResponse[] {
  const parsed = Papa.parse<any>(csvText, {
    header: false,
    skipEmptyLines: true,
  });

  const records: SurveyResponse[] = [];
  const rows = parsed.data;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    // Skip header row
    if (i === 0 && (row[0].includes("Carimbo") || row[0].includes("Timestamp") || row[0].includes("data"))) {
      continue;
    }

    if (!row || row.length === 0) continue;

    // Merge columns spanning different dynamic form branches
    const freq = (row[7] || row[10] || "").trim();
    const criteriaRaw = (row[8] || row[11] || "").trim();
    const motivationRaw = (row[9] || row[12] || "").trim();

    // Map each row to our interface, standardizing values where necessary
    const res: SurveyResponse = {
      id: `${i}-${row[0]}`,
      timestamp: row[0] || "",
      genero: (row[1] || "Não informado").trim(),
      faixa_etaria: (row[2] || "Não informada").trim(),
      regiao: normalizeRegion(row[3] || "Não informada"),
      faz_exames: (row[4] || "Não").trim(),
      tem_plano: (row[5] || "Não").trim(),
      qual_plano: normalizeInsurance(row[6] || ""),
      frequencia: normalizeFrequency(freq),
      criterios_escolha: criteriaRaw ? criteriaRaw.split(",").map((s: string) => s.trim()).filter(Boolean) : [],
      motivacao: motivationRaw || "Não especificado",
      interesse_pacotes: (row[13] || "Não").trim(),
      laboratorio_atual: normalizeLab(row[14] || ""),
      motivo_troca: row[15] ? row[15].split(",").map((s: string) => s.trim()).filter(Boolean) : [],
      interesse_coleta_domiciliar: (row[16] || "Não").trim(),
      canal_agendamento: (row[17] || "Não especificado").trim(),
      sugestao: (row[18] || "").trim(),
      nome: (row[19] || "Anônimo").trim(),
      telefone: (row[20] || "").trim(),
    };

    records.push(res);
  }

  return records;
}

export function computeMetricSummary(responses: SurveyResponse[]): MetricSummary {
  const totalCount = responses.length;
  if (totalCount === 0) {
    return {
      totalCount: 0,
      healthInsuranceCount: 0,
      healthInsurancePct: 0,
      homeCollectionCount: 0,
      homeCollectionPct: 0,
      packagesInterestCount: 0,
      packagesInterestPct: 0,
      topCompetitor: "Nenhum",
    };
  }

  // Count metrics
  let healthInsuranceCount = 0;
  let homeCollectionCount = 0;
  let packagesInterestCount = 0;
  
  // Frequency map for competitors
  const competitorFreq: Record<string, number> = {};

  responses.forEach((res) => {
    // Has health insurance
    if (res.tem_plano.toLowerCase() === "sim") {
      healthInsuranceCount++;
    }

    // Interested in home collection (coleta domiciliar)
    if (res.interesse_coleta_domiciliar.toLowerCase() === "sim") {
      homeCollectionCount++;
    }

    // Interested in basic packs (pacotes fechados)
    if (res.interesse_pacotes.toLowerCase() === "sim") {
      packagesInterestCount++;
    }

    // Competitor tabulation (excluding our own company/null)
    const normLab = res.laboratorio_atual;
    if (normLab && normLab !== "Nenhum / Não lembra" && normLab !== "Lab Prime Potengi") {
      competitorFreq[normLab] = (competitorFreq[normLab] || 0) + 1;
    }
  });

  // Calculate top competitor
  let topCompetitor = "Nenhum";
  let maxCompetitorCount = -1;
  Object.entries(competitorFreq).forEach(([lab, count]) => {
    if (count > maxCompetitorCount) {
      maxCompetitorCount = count;
      topCompetitor = lab;
    }
  });

  return {
    totalCount,
    healthInsuranceCount,
    healthInsurancePct: Math.round((healthInsuranceCount / totalCount) * 1000) / 10,
    homeCollectionCount,
    homeCollectionPct: Math.round((homeCollectionCount / totalCount) * 1000) / 10,
    packagesInterestCount,
    packagesInterestPct: Math.round((packagesInterestCount / totalCount) * 1000) / 10,
    topCompetitor,
  };
}
