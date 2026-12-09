export interface SurveyResponse {
  id: string; // Unique index-based string or timestamp
  timestamp: string;
  genero: string;
  faixa_etaria: string;
  regiao: string;
  faz_exames: string;
  tem_plano: string;
  qual_plano: string;
  frequencia: string;
  criterios_escolha: string[]; // Splitted by comma
  motivacao: string;
  interesse_pacotes: string;
  laboratorio_atual: string;
  motivo_troca: string[]; // Splitted by comma
  interesse_coleta_domiciliar: string;
  canal_agendamento: string;
  sugestao: string;
  nome: string;
  telefone: string;
}

export interface MetricSummary {
  totalCount: number;
  healthInsuranceCount: number;
  healthInsurancePct: number;
  homeCollectionCount: number;
  homeCollectionPct: number;
  packagesInterestCount: number;
  packagesInterestPct: number;
  topCompetitor: string;
}

export interface ChartDataPoint {
  name: string;
  value: number;
  percentage?: number;
}
