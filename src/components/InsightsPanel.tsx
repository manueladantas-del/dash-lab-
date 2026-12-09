import React from "react";
import { Lightbulb, Shield, PhoneCall, TrendingUp, DollarSign, Award } from "lucide-react";
import { SurveyResponse, MetricSummary } from "../types";

interface InsightsPanelProps {
  responses: SurveyResponse[];
  summary: MetricSummary;
}

export default function InsightsPanel({ responses, summary }: InsightsPanelProps) {
  // Let's do some extra analysis to find the top health plan and WhatsApp percentage
  const total = responses.length;

  const insurancePlans: Record<string, number> = {};
  let whatsappCount = 0;
  let medicalOrderCount = 0; // Pedido médico
  let routineCheckupCount = 0; // Checkup de rotina

  responses.forEach((res) => {
    // Top insurance plans
    if (res.tem_plano.toLowerCase() === "sim" && res.qual_plano && res.qual_plano !== "Particular" && res.qual_plano !== "Particular (Sem Plano)") {
      insurancePlans[res.qual_plano] = (insurancePlans[res.qual_plano] || 0) + 1;
    }
    // Booking channel
    if (res.canal_agendamento.toLowerCase().includes("whatsapp")) {
      whatsappCount++;
    }
    // Motivations
    const m = res.motivacao.toLowerCase();
    if (m.includes("pedido") || m.includes("médico")) {
      medicalOrderCount++;
    }
    if (m.includes("check-up") || m.includes("rotina")) {
      routineCheckupCount++;
    }
  });

  // Calculate top plan
  let topPlan = "Unimed"; // default/fallback
  let maxPlanCount = 0;
  Object.entries(insurancePlans).forEach(([plan, count]) => {
    if (count > maxPlanCount) {
      maxPlanCount = count;
      topPlan = plan;
    }
  });

  const whatsappPct = total > 0 ? Math.round((whatsappCount / total) * 1000) / 10 : 0;
  const medicalOrderPct = total > 0 ? Math.round((medicalOrderCount / total) * 1000) / 10 : 0;
  const routinePct = total > 0 ? Math.round((routineCheckupCount / total) * 1000) / 10 : 0;

  // Let's generate 5 diverse insight items
  const insights = [
    {
      id: "credentialing",
      title: "Credenciamento de Convênios",
      icon: <Shield className="w-5 h-5 text-emerald-400" />,
      borderColor: "border-l-teal-500",
      headline: summary.healthInsurancePct > 60 ? "Prioridade de Credenciamento Altíssima" : "Estratégia de Parcerias Relevante",
      text: summary.healthInsurancePct > 60 
        ? `Com ${summary.healthInsurancePct}% dos respondentes possuindo plano de saúde, fechar credenciamento com operadoras (liderado por ${topPlan}) é crítico para viabilizar o fluxo inicial de clientes.`
        : `Como ${100 - summary.healthInsurancePct}% preferem o particular ou não têm plano, há um mercado massivo para pacotes corporativos de baixo custo.`
    },
    {
      id: "whatsapp",
      title: "Agendamento por WhatsApp",
      icon: <PhoneCall className="w-5 h-5 text-[#11A4CE]" />,
      borderColor: "border-l-[#11A4CE]",
      headline: whatsappPct > 50 ? "WhatsApp como Canal Mandatório" : "WhatsApp tem Forte Preferência",
      text: `O WhatsApp é o portal de agendamento preferido de ${whatsappPct}% das pessoas de Natal/região. O laboratório deve possuir integração inteligente e automática neste canal desde o primeiro dia.`
    },
    {
      id: "competitors",
      title: "Benchmark Concorrencial",
      icon: <Award className="w-5 h-5 text-sky-400" />,
      borderColor: "border-l-sky-500",
      headline: `Monitorar o concorrente ${summary.topCompetitor}`,
      text: `O laboratório ${summary.topCompetitor} é o player mais mencionado na região. Para atrair esses usuários, o marketing deve focar em conveniências como agendamento veloz e ausência de filas, que são fortes gatilhos de troca de laboratório.`
    },
    {
      id: "domiciliary",
      title: "Serviço de Coleta Domiciliar",
      icon: <TrendingUp className="w-5 h-5 text-cyan-400" />,
      borderColor: "border-l-cyan-500",
      headline: summary.homeCollectionPct > 50 ? "Excelente Tração para Coleta Domiciliar" : "Coleta Domiciliar como Diferencial",
      text: `${summary.homeCollectionPct}% demonstraram forte interesse em coleta residencial. Implementar uma frota enxuta ou parcerias para agendamento domiciliar constitui um catalisador de vendas premium.`
    },
    {
      id: "pricing",
      title: "Pacotes e Check-ups Fechados",
      icon: <DollarSign className="w-5 h-5 text-amber-400" />,
      borderColor: "border-l-amber-500",
      headline: summary.packagesInterestPct > 50 ? "Alta Demanda por Pacotes Preventivos" : "Oportunidade para Parcerias de Clínicas",
      text: `Interesse em combos de preço fechado atinge ${summary.packagesInterestPct}% da amostra. Criar pacotes familiares e preventivos periódicos impulsiona o volume e aumenta o ticket médio particular.`
    }
  ];

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-6">
        <Lightbulb className="w-6 h-6 text-[#11A4CE]" />
        <div>
          <h3 className="text-lg font-bold text-slate-800 tracking-tight">Painel de Insights Estratégicos</h3>
          <p className="text-slate-500 text-xs">
            Recomendações e conclusões calculadas de forma dinâmica e automatizada baseadas nos dados coletados
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {insights.map((ins) => (
          <div
            key={ins.id}
            className={`bg-slate-50/80 border border-slate-100 border-l-4 ${ins.borderColor} rounded-xl p-4 transition-all duration-300 hover:scale-[1.02] flex flex-col justify-between hover:shadow-sm`}
          >
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="p-1.5 rounded bg-white border border-slate-200/60 shadow-sm shrink-0">
                  {ins.icon}
                </div>
                <span className="text-xs font-semibold text-slate-500 tracking-wider uppercase">
                  {ins.title}
                </span>
              </div>
              <h4 className="text-sm font-bold text-slate-800 mb-2 leading-snug">
                {ins.headline}
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                {ins.text}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
