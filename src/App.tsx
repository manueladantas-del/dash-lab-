import React, { useState, useEffect, useMemo } from "react";
import { 
  Users, Award, Truck, Shield, Flame, Activity, RefreshCw, 
  FileSpreadsheet, Search, ArrowUpRight, ChevronDown, ChevronUp, 
  Download, Eye, AlertCircle, Settings, Key, Link2, ExternalLink,
  PhoneCall, Calendar, CheckCircle2, ChevronRight, HelpCircle
} from "lucide-react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area
} from "recharts";

import { SurveyResponse, MetricSummary } from "./types";
import { FALLBACK_CSV } from "./fallbackData";
import { parseCSVToSurveyResponses, computeMetricSummary } from "./utils/parser";

import KPICard from "./components/KPICard";
import SetupScreen from "./components/SetupScreen";
import InsightsPanel from "./components/InsightsPanel";
import ResponsesTable from "./components/ResponsesTable";
import Logo from "./components/Logo";

// Colors for Pie/Donut Chart slices
const COLORS = [
  "#11A4CE", // Brand Sky Blue
  "#0B4D8C", // Brand Royal Navy
  "#38BDF8", // Light Sky Blue
  "#6366F1", // Indigo
  "#A78BFA", // Light Violet
  "#34D399", // Emerald
  "#FBBF24", // Amber
  "#FB7185"  // Rose Accent
];

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="min-h-screen bg-white flex justify-center items-center p-6 text-slate-850">
      <div className="max-w-md w-full bg-slate-50 border border-red-200 rounded-2xl p-6 shadow-sm text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-slate-850 mb-2">Falha na Sincronização</h3>
        <p className="text-slate-500 text-sm mb-6 leading-relaxed">
          {message || "Não foi possível carregar os dados do Google Sheets de forma dinâmica."}
        </p>
        <div className="flex flex-col gap-2">
          <button
            onClick={onRetry}
            className="bg-[#11A4CE] text-white hover:bg-[#0ea5e9] font-bold py-2.5 px-6 rounded-xl text-xs transition-colors cursor-pointer"
          >
            Tentar Sincronizar Agora
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorStr, setErrorStr] = useState<string | null>(null);
  
  const [csvSource, setCsvSource] = useState<"env" | "custom" | "fallback">("fallback");
  const [rawData, setRawData] = useState<string>("");
  const [hasEnvUrl, setHasEnvUrl] = useState(false);
  const [customUrl, setCustomUrl] = useState<string>("");
  const [showConfigPanel, setShowConfigPanel] = useState(false);
  
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState(60);
  const [activeTab, setActiveTab] = useState<"visao_geral" | "demograficos" | "habitos" | "convenios" | "concorrencia" | "oportunidades" | "sugestoes">("visao_geral");

  // Load initial configurations (such as checking env variables or loading localStorage values)
  useEffect(() => {
    async function checkServerConfig() {
      try {
        const res = await fetch("/api/config");
        if (res.ok) {
          const config = await res.json();
          setHasEnvUrl(config.hasEnvUrl);
        }
      } catch (err) {
        console.error("Could not fetch server config, using browser state");
      }
      
      const storedUrl = localStorage.getItem("CUSTOM_SHEET_CSV_URL") || "";
      if (storedUrl) {
        setCustomUrl(storedUrl);
      }
      
      // Initial trigger to load correct data
      await fetchData();
    }
    
    checkServerConfig();
  }, []);

  // Fetch function
  const fetchData = async (options?: { forceUrl?: string; forceSource?: "env" | "custom" | "fallback" }) => {
    setRefreshing(true);
    setErrorStr(null);

    // Determine target mode and URL
    let targetSource = options?.forceSource;
    let targetUrl = options?.forceUrl;

    if (!targetSource) {
      // Auto resolve source
      const storedUrl = localStorage.getItem("CUSTOM_SHEET_CSV_URL") || "";
      if (hasEnvUrl) {
        targetSource = "env";
      } else if (storedUrl) {
        targetSource = "custom";
        targetUrl = storedUrl;
      } else {
        targetSource = "fallback";
      }
    }

    if (targetSource === "fallback") {
      // Fast load from bundled file
      setRawData(FALLBACK_CSV);
      setCsvSource("fallback");
      setLastUpdated(new Date());
      setCountdown(60);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      let endpoint = "/api/sheet-data";
      const params = new URLSearchParams();
      if (targetSource === "custom" && targetUrl) {
        params.set("url", targetUrl);
      }
      params.set("t", Date.now().toString());
      endpoint += "?" + params.toString();

      const res = await fetch(endpoint);
      const resJson = await res.json();

      if (res.ok && resJson.status === "success" && resJson.data) {
        setRawData(resJson.data);
        setCsvSource(targetSource);
        setLastUpdated(new Date());
        setCountdown(60);
        setErrorStr(null);
      } else {
        // Empty state or Server error status
        if (resJson.status === "empty") {
          // If custom linking failed, fall back to showing demo but record that we couldn't load custom link
          throw new Error("Sua planilha de destino não retornou dados. Confirme se ela foi publicada como CSV corretamente.");
        } else {
          throw new Error(resJson.message || "Erro desconhecido ao carregar a planilha.");
        }
      }
    } catch (err: any) {
      console.error("Network fetch failed:", err);
      setErrorStr(err.message || "Não foi possível conectar ao Google Sheets. Verifique sua conexão ou a URL inserida.");
      
      // If we failed initial fetch and had a custom URL, don't crash, let them edit it
      if (loading) {
        setCsvSource("fallback"); // load demo so they don't see blank page
        setRawData(FALLBACK_CSV);
        setLastUpdated(new Date());
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Auto Refresh & Countdown Scheduler
  useEffect(() => {
    // Falls back to no timers if loading simulation
    if (csvSource === "fallback") return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchData();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [csvSource, customUrl, hasEnvUrl]);

  // Actions
  const handleSaveCustomUrl = async (url: string) => {
    localStorage.setItem("CUSTOM_SHEET_CSV_URL", url);
    setCustomUrl(url);
    setShowConfigPanel(false);
    setLoading(true);
    await fetchData({ forceUrl: url, forceSource: "custom" });
  };

  const handleDisconnect = async () => {
    localStorage.removeItem("CUSTOM_SHEET_CSV_URL");
    setCustomUrl("");
    setLoading(true);
    setShowConfigPanel(false);
    await fetchData({ forceSource: "fallback" });
  };

  const handleLoadFallbackData = async () => {
    setShowConfigPanel(false);
    setLoading(true);
    await fetchData({ forceSource: "fallback" });
  };

  // PARSED DATA SELECTORS
  const responses = useMemo(() => {
    if (!rawData) return [];
    return parseCSVToSurveyResponses(rawData);
  }, [rawData]);

  const summary = useMemo(() => {
    return computeMetricSummary(responses);
  }, [responses]);

  // CHART 1: Faixa Etária Distribution
  const faixaEtariaChartData = useMemo(() => {
    const categories = [
      "Menos de 18 anos",
      "18 a 24 anos",
      "25 a 34 anos",
      "35 a 44 anos",
      "45 a 54 anos",
      "55 a 64 anos",
      "65 anos ou mais"
    ];
    const counts: Record<string, number> = {};
    categories.forEach(c => counts[c] = 0);

    responses.forEach(r => {
      if (counts[r.faixa_etaria] !== undefined) {
        counts[r.faixa_etaria]++;
      } else {
        // Fallback or fuzzy matching
        const matched = categories.find(c => r.faixa_etaria.toLowerCase().includes(c.toLowerCase()));
        if (matched) counts[matched]++;
      }
    });

    return categories.map(name => ({
      name,
      value: counts[name] || 0,
      percentage: responses.length ? Math.round(((counts[name] || 0) / responses.length) * 1000) / 10 : 0
    }));
  }, [responses]);

  // CHART 2: Gênero Donut Chart
  const generoChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "Feminino": 0,
      "Masculino": 0,
      "Outro / Não Informado": 0
    };

    responses.forEach(r => {
      const g = r.genero.trim();
      if (g === "Feminino" || g === "Masculino") {
        counts[g]++;
      } else {
        counts["Outro / Não Informado"]++;
      }
    });

    return Object.entries(counts)
      .filter(([_, value]) => value > 0)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }));
  }, [responses]);

  // CHART 3: Região Horizontal bar chart
  const regiaoChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      if (!r.regiao) return;
      counts[r.regiao] = (counts[r.regiao] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.value - a.value);
  }, [responses]);

  // CHART 4: Frequência de exames
  const frequenciaChartData = useMemo(() => {
    const order = [
      "Quase nunca", 
      "1 vez por ano", 
      "2 vezes por ano", 
      "3 a 4 vezes por ano", 
      "5 vezes ou mais"
    ];
    const counts: Record<string, number> = {};
    order.forEach(o => counts[o] = 0);

    responses.forEach(r => {
      if (counts[r.frequencia] !== undefined) {
        counts[r.frequencia]++;
      }
    });

    return order.map(name => ({
      name,
      value: counts[name] || 0,
      percentage: responses.length ? Math.round(((counts[name] || 0) / responses.length) * 1000) / 10 : 0
    }));
  }, [responses]);

  // CHART 5: Escolha do Laboratório (Deicison criteria split by comma, ranked)
  const criteriosChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      r.criterios_escolha.forEach(crit => {
        counts[crit] = (counts[crit] || 0) + 1;
      });
    });

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 100) : 0 // Frequency percentage of respondents
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10); // Display top 10 criteria
  }, [responses]);

  // CHART 6: Motivo Troca de Laboratório (ranked)
  const trocaChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      r.motivo_troca.forEach(mot => {
        counts[mot] = (counts[mot] || 0) + 1;
      });
    });

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 100) : 0
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [responses]);

  // CHART 7: Laboratórios Concorrentes mais citados
  const laboratoriosChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      if (!r.laboratorio_atual) return;
      counts[r.laboratorio_atual] = (counts[r.laboratorio_atual] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.value - a.value);
  }, [responses]);

  // CHART 8: Motivação Primária (Donut Chart)
  const motivacaoChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      const mot = r.motivacao.trim();
      if (!mot) return;
      counts[mot] = (counts[mot] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.value - a.value);
  }, [responses]);

  // CHART 9: Planos de Saúde mais frequentes (excluindo Particular)
  const planosChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      const p = r.qual_plano;
      if (!p || p === "Particular (Sem Plano)" || p === "Particular") return;
      counts[p] = (counts[p] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.value - a.value);
  }, [responses]);

  // CHART 10: Canal preferido agendamento (Donut)
  const canalChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      const c = r.canal_agendamento;
      if (!c) return;
      counts[c] = (counts[c] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.value - a.value);
  }, [responses]);

  // NEW CHART 11: Costuma fazer exames laboratoriais (Donut)
  const fazExamesChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "Sim": 0,
      "Não": 0
    };
    responses.forEach(r => {
      const v = r.faz_exames.trim();
      if (v === "Sim" || v === "Não") {
        counts[v]++;
      } else if (v) {
        if (v.toLowerCase().startsWith("s") || v.toLowerCase().includes("sim")) counts["Sim"]++;
        else counts["Não"]++;
      }
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
      percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
    }));
  }, [responses]);

  // NEW CHART 12: Possui plano de saúde (Donut)
  const temPlanoChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "Sim": 0,
      "Não": 0
    };
    responses.forEach(r => {
      const v = r.tem_plano.trim();
      if (v === "Sim" || v === "Não") {
        counts[v]++;
      } else if (v) {
        if (v.toLowerCase().startsWith("s") || v.toLowerCase().includes("sim")) counts["Sim"]++;
        else counts["Não"]++;
      }
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
      percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
    }));
  }, [responses]);

  // NEW CHART 13: Interesse em pacotes de exames (Donut)
  const interessePacotesChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "Sim": 0,
      "Não": 0,
      "Talvez": 0
    };
    responses.forEach(r => {
      const v = r.interesse_pacotes.trim();
      if (v.toLowerCase().startsWith("sim")) {
        counts["Sim"]++;
      } else if (v.toLowerCase().startsWith("não")) {
        counts["Não"]++;
      } else if (v.toLowerCase().startsWith("talvez")) {
        counts["Talvez"]++;
      } else if (v) {
        if (v.toLowerCase().includes("sim")) counts["Sim"]++;
        else if (v.toLowerCase().includes("talvez")) counts["Talvez"]++;
        else counts["Não"]++;
      }
    });

    return Object.entries(counts)
      .filter(([_, value]) => value > 0)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }));
  }, [responses]);

  // NEW CHART 14: Interesse em coleta domiciliar (Donut)
  const interesseColetaChartData = useMemo(() => {
    const counts: Record<string, number> = {
      "Sim": 0,
      "Não": 0,
      "Talvez": 0
    };
    responses.forEach(r => {
      const v = r.interesse_coleta_domiciliar.trim();
      if (v.toLowerCase().startsWith("sim")) {
        counts["Sim"]++;
      } else if (v.toLowerCase().startsWith("não")) {
        counts["Não"]++;
      } else if (v.toLowerCase().startsWith("talvez")) {
        counts["Talvez"]++;
      } else if (v) {
        if (v.toLowerCase().includes("sim")) counts["Sim"]++;
        else if (v.toLowerCase().includes("talvez")) counts["Talvez"]++;
        else counts["Não"]++;
      }
    });

    return Object.entries(counts)
      .filter(([_, value]) => value > 0)
      .map(([name, value]) => ({
        name,
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }));
  }, [responses]);

  // NEW CHART 15: Respostas por Dia (Engajamento temporal)
  const respostasPorDiaChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    responses.forEach(r => {
      if (!r.timestamp) return;
      const parts = r.timestamp.split(" ");
      if (parts.length > 0) {
        const datePart = parts[0];
        const dateString = datePart.substring(0, 5); // e.g. "25/05", "02/06"
        counts[dateString] = (counts[dateString] || 0) + 1;
      }
    });

    return Object.entries(counts)
      .map(([name, value]) => ({ 
        name, 
        value,
        percentage: responses.length ? Math.round((value / responses.length) * 1000) / 10 : 0
      }))
      .sort((a, b) => {
        const [dayA, monthA] = a.name.split("/").map(Number);
        const [dayB, monthB] = b.name.split("/").map(Number);
        if (monthA !== monthB) return monthA - monthB;
        return dayA - dayB;
      });
  }, [responses]);

  // NEW CHART 16: Temas da Sugestões (Frequência qualitativa)
  const sugestoesChartData = useMemo(() => {
    const counts = {
      "Parceria Unimed / Planos": 0,
      "Atendimento Humanizado": 0,
      "Preço Acessível / Combos": 0,
      "WhatsApp / Facilidade Agendamento": 0,
      "Coleta Domiciliar / Residencial": 0,
      "Resultado Rápido / Confiança": 0,
      "Qualidade da Coleta (Veia Difícil)": 0
    };

    responses.forEach(r => {
      const sug = (r.sugestao || "").toLowerCase();
      if (!sug) return;
      if (sug.includes("unimed") || sug.includes("plano") || sug.includes("convenio") || sug.includes("convênio") || sug.includes("fechada") || sug.includes("unimed drive")) {
        counts["Parceria Unimed / Planos"]++;
      }
      if (sug.includes("atend") || sug.includes("humaniz") || sug.includes("atenção") || sug.includes("paci")) {
        counts["Atendimento Humanizado"]++;
      }
      if (sug.includes("preço") || sug.includes("preco") || sug.includes("combo") || sug.includes("barat") || sug.includes("acessível") || sug.includes("pagamento")) {
        counts["Preço Acessível / Combos"]++;
      }
      if (sug.includes("whatsapp") || sug.includes("whats") || sug.includes("agend") || sug.includes("envia")) {
        counts["WhatsApp / Facilidade Agendamento"]++;
      }
      if (sug.includes("domiciliar") || sug.includes("domicilio") || sug.includes("coleta") || sug.includes("casa") || sug.includes("família") || sug.includes("idoso")) {
        counts["Coleta Domiciliar / Residencial"]++;
      }
      if (sug.includes("confian") || sug.includes("resultado") || sug.includes("rapidez") || sug.includes("rápido") || sug.includes("rapido") || sug.includes("saída")) {
        counts["Resultado Rápido / Confiança"]++;
      }
      if (sug.includes("veia") || sug.includes("enferm") || sug.includes("furada") || sug.includes("empat") || sug.includes("furo")) {
        counts["Qualidade da Coleta (Veia Difícil)"]++;
      }
    });

    const totalSuggestions = responses.filter(r => r.sugestao.trim()).length || 1;

    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        percentage: Math.round((value / totalSuggestions) * 100)
      }))
      .filter(item => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [responses]);

  // Insight generator helper
  const getMajorityInsight = (data: any[], countField: string = "value", pctField: string = "percentage") => {
    if (!data || data.length === 0) return "Sem dados suficientes";
    let top = data[0];
    data.forEach(item => {
      if (item[countField] > top[countField]) {
        top = item;
      }
    });
    const pctStr = top[pctField] !== undefined ? ` • ${top[pctField]}%` : "";
    return `Consumidor Majoritário: ${top.name} (${top[countField]} respostas${pctStr})`;
  };

  // Custom tooltips
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-slate-200 p-2.5 text-xs rounded-xl text-slate-800 font-medium shadow-md">
          <p className="text-slate-550 font-semibold mb-1 truncate max-w-[200px]">{payload[0].name}</p>
          <p className="text-[#0B4D8C] font-semibold flex items-center justify-between gap-3">
            <span>Respondentes:</span>
            <strong className="text-slate-900 font-bold">{payload[0].value}</strong>
          </p>
          {payload[0].payload.percentage !== undefined && (
            <p className="text-[#11A4CE] font-semibold flex items-center justify-between gap-3 mt-1 pl-0">
              <span>Proporção:</span>
              <strong className="text-slate-900 font-bold">{payload[0].payload.percentage}%</strong>
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  // Render Skeleton initially
  if (loading) {
    return (
      <div className="min-h-screen bg-white text-slate-700 p-6 space-y-6">
        <div className="flex justify-between items-center bg-slate-50 p-5 rounded-2xl border border-slate-200 animate-pulse">
          <div className="h-8 w-48 bg-slate-100 rounded-lg"></div>
          <div className="h-6 w-38 bg-slate-100 rounded-lg"></div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-slate-50 border border-slate-200 h-28 rounded-xl p-5 animate-pulse flex flex-col justify-between">
              <div className="h-4 w-24 bg-slate-100 rounded flex-shrink-0"></div>
              <div className="h-8 w-16 bg-slate-100 rounded mt-2 flex-shrink-0"></div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-slate-50 border border-slate-200 h-[380px] rounded-xl p-5 animate-pulse"></div>
          <div className="bg-slate-50 border border-slate-200 h-[380px] rounded-xl p-5 animate-pulse"></div>
        </div>
      </div>
    );
  }

  // Handle crash state
  if (errorStr && responses.length === 0) {
    return <ErrorState message={errorStr} onRetry={() => fetchData()} />;
  }

  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans p-4 md:p-6 pb-20 select-none">
      
      {/* HEADER BAR */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-white border border-slate-200/80 rounded-2xl p-5 mb-6 shadow-sm relative overflow-hidden">
        {/* Glow decoration */}
        <div className="absolute top-0 left-0 w-1.5 h-full bg-[#11A4CE]"></div>
        
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <Logo className="h-12 md:h-[58px]" lightText={false} />
          <div className="hidden sm:block h-10 w-px bg-slate-200"></div>
          <div>
            <span className="inline-block bg-[#11A4CE]/10 text-[#11A4CE] text-[9px] uppercase font-black tracking-widest px-2 py-0.5 rounded border border-[#11A4CE]/25">
              PESQUISA DE MERCADO
            </span>
            <p className="text-slate-500 text-xs mt-1 font-light">
              Painel Executivo de Business Intelligence • Natal e Região, RN
            </p>
          </div>
        </div>

        {/* Sync Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Connection status tag */}
          {csvSource === "env" && (
            <div className="bg-sky-50 border border-[#11A4CE]/30 text-[#0B4D8C] text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 font-bold">
              <span className="w-1.5 h-1.5 bg-[#11A4CE] rounded-full animate-ping"></span>
              <span>Sheets Conectado (Servidor)</span>
            </div>
          )}
          {csvSource === "custom" && (
            <div className="bg-[#11A4CE]/10 border border-[#11A4CE]/25 text-[#0B4D8C] text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 font-bold">
              <span className="w-1.5 h-1.5 bg-[#11A4CE] rounded-full animate-pulse"></span>
              <span>Sheets Customizado</span>
            </div>
          )}
          {csvSource === "fallback" && (
            <span className="bg-slate-100 border border-slate-200 text-slate-500 text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 font-semibold">
              <span>Modo Demonstração (Natal, RN)</span>
            </span>
          )}

          {/* Schedulers */}
          {csvSource !== "fallback" && lastUpdated && (
            <div className="text-[11px] text-slate-500 font-mono hidden lg:block">
              Atualizando em <strong className="text-slate-800">{countdown}s</strong>
            </div>
          )}

          {/* Sync indicator */}
          {lastUpdated && (
            <span className="text-xs text-slate-400 font-light font-mono block">
              Atualizado: {lastUpdated.toLocaleTimeString()}
            </span>
          )}

          {/* Refresh action */}
          <button
            onClick={() => fetchData()}
            disabled={refreshing}
            className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-800 rounded-xl border border-slate-200 transition-colors cursor-pointer disabled:opacity-40 shadow-xs"
            title="Atualizar agora"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-[#11A4CE]" : ""}`} />
          </button>

          {/* Settings button */}
          <button
            onClick={() => setShowConfigPanel(!showConfigPanel)}
            className={`p-2.5 rounded-xl border transition-all cursor-pointer shadow-xs ${
              showConfigPanel 
                ? "bg-[#11A4CE] border-[#11A4CE] text-white hover:bg-[#0ea5e9]" 
                : "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200 hover:text-slate-850"
            }`}
            title="Configurar Planilha"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ERROR BANNER IF FETCH SUB-REFRESH FAILS */}
      {errorStr && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-xl text-red-850 text-xs flex items-center justify-between mb-6 gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
            <span>
              <strong>Falha ao atualizar dados:</strong> {errorStr}. Os dados atuais estão preservados localmente no painel.
            </span>
          </div>
          <button 
            type="button" 
            onClick={() => setErrorStr(null)}
            className="text-red-750 hover:underline text-xs font-semibold cursor-pointer"
          >
            Ocultar aviso
          </button>
        </div>
      )}

      {/* CONFIGURATION PANEL (SETTINGS DROPDOWN) */}
      {showConfigPanel && (
        <div className="bg-slate-50 border border-slate-200 p-6 rounded-2xl shadow-xs mb-6 text-slate-700 transition-all">
          <SetupScreen 
            onSaveUrl={handleSaveCustomUrl} 
            onUseFallback={handleLoadFallbackData}
            initialUrl={customUrl}
            isEnvActive={hasEnvUrl} 
          />
          {(customUrl || csvSource === "custom" || csvSource === "fallback") && (
            <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-slate-200">
              {customUrl && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="bg-red-50 hover:bg-red-100 border border-red-200 text-red-650 font-semibold px-4 py-2 rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Desconectar Planilha Customizada
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowConfigPanel(false)}
                className="bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-800 border border-slate-200 px-4 py-2 rounded-xl text-xs transition-colors cursor-pointer shadow-xs font-semibold"
              >
                Voltar ao Painel
              </button>
            </div>
          )}
        </div>
      )}

      {/* SECTION 1 — KPI CARDS (top row, 5 cards) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <KPICard
          title="Total de Respostas"
          value={summary.totalCount}
          subtitle="Respondentes válidos"
          icon={<Users className="w-5 h-5" />}
          trend={`${responses.length ? "100" : "0"}% participativa`}
        />
        <KPICard
          title="Com Plano de Saúde"
          value={`${summary.healthInsurancePct}%`}
          subtitle={`${summary.healthInsuranceCount} utilizam planos`}
          icon={<Shield className="w-5 h-5" />}
          trend="Demanda Corporativa"
        />
        <KPICard
          title="Interesse em Coleta"
          value={`${summary.homeCollectionPct}%`}
          subtitle={`${summary.homeCollectionCount} respostas positivas`}
          icon={<Truck className="w-5 h-5" />}
          trend="Serviço de Coleta"
        />
        <KPICard
          title="Interesse em Pacotes"
          value={`${summary.packagesInterestPct}%`}
          subtitle="Preço fixo / Check-ups"
          icon={<Award className="w-5 h-5" />}
          trend="Ticket Particular"
        />
        <KPICard
          title="Principal Concorrente"
          value={summary.topCompetitor}
          subtitle="Laboratório mais citado"
          icon={<Flame className="w-5 h-5 text-amber-400" />}
          trend="Benchmark Local"
        />
      </section>

      {/* TABS CONTAINER HEADER */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-2 mb-6 shadow-xs flex flex-wrap gap-1.5 justify-between">
        <button
          onClick={() => setActiveTab("visao_geral")}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold tracking-tight transition-all duration-300 cursor-pointer ${
            activeTab === "visao_geral"
              ? "bg-[#11A4CE] text-white shadow-md shadow-[#11A4CE]/20"
              : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <BarChart className="w-4 h-4 shrink-0" />
          <span>Visão Geral</span>
        </button>

        <button
          onClick={() => setActiveTab("demograficos")}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold tracking-tight transition-all duration-300 cursor-pointer ${
            activeTab === "demograficos"
              ? "bg-[#11A4CE] text-white shadow-md shadow-[#11A4CE]/20"
              : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>Perfil Demográfico</span>
        </button>

        <button
          onClick={() => setActiveTab("habitos")}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold tracking-tight transition-all duration-300 cursor-pointer ${
            activeTab === "habitos"
              ? "bg-[#11A4CE] text-white shadow-md shadow-[#11A4CE]/20"
              : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <Activity className="w-4 h-4 shrink-0" />
          <span>Hábitos de Saúde</span>
        </button>

        <button
          onClick={() => setActiveTab("convenios")}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold tracking-tight transition-all duration-300 cursor-pointer ${
            activeTab === "convenios"
              ? "bg-[#11A4CE] text-white shadow-md shadow-[#11A4CE]/20"
              : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <Shield className="w-4 h-4 shrink-0" />
          <span>Planos &amp; Convênios</span>
        </button>

        <button
          onClick={() => setActiveTab("concorrencia")}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold tracking-tight transition-all duration-300 cursor-pointer ${
            activeTab === "concorrencia"
              ? "bg-[#11A4CE] text-white shadow-md shadow-[#11A4CE]/20"
              : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <Flame className="w-4 h-4 shrink-0" />
          <span>Decisão &amp; Marcas</span>
        </button>

        <button
          onClick={() => setActiveTab("oportunidades")}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold tracking-tight transition-all duration-300 cursor-pointer ${
            activeTab === "oportunidades"
              ? "bg-[#11A4CE] text-white shadow-md shadow-[#11A4CE]/20"
              : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <Truck className="w-4 h-4 shrink-0" />
          <span>Canais &amp; Expansão</span>
        </button>

        <button
          onClick={() => setActiveTab("sugestoes")}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold tracking-tight transition-all duration-300 cursor-pointer ${
            activeTab === "sugestoes"
              ? "bg-[#11A4CE] text-white shadow-md shadow-[#11A4CE]/20"
              : "text-slate-600 hover:text-slate-800 hover:bg-slate-50"
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Feedback &amp; Sugestões</span>
        </button>
      </div>

      {/* TABS CONTENT */}
      {activeTab === "visao_geral" && (
        <div className="space-y-6 mb-6 animate-fadeIn">
          
          {/* TEMPORAL TREND ROW */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm transition-all duration-300">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
              <div>
                <span className="bg-[#11A4CE]/10 text-[#11a4ce] text-[9px] tracking-widest font-black uppercase px-2 py-0.5 rounded">HISTÓRICO DE RESPOSTAS</span>
                <h3 className="text-sm font-bold text-slate-800 mt-1">Linha do Tempo de Respostas Recebidas</h3>
                <p className="text-slate-500 text-xs">Acompanhamento do volume diário de captação de dados da pesquisa de mercado</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400 font-medium">Total Acumulado</p>
                <p className="text-lg font-bold text-[#11A4CE] font-display">{responses.length} Respostas</p>
              </div>
            </div>
            <div className="h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={respostasPorDiaChartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#11A4CE" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#11A4CE" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={10} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="value" stroke="#11A4CE" strokeWidth={2} fillOpacity={1} fill="url(#colorValue)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* THEMATIC SECTION 1: PERFIL DEMOGRÁFICO */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-5 h-5 text-[#11A4CE]" />
              <h2 className="text-sm font-black text-slate-750 tracking-wider uppercase font-display">1. Perfil Demográfico dos Respondentes</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Região */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Região de Residência</h3>
                <div className="h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={regiaoChartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" horizontal={false} />
                      <XAxis type="number" stroke="#64748B" fontSize={9} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#64748B" fontSize={9} tickLine={false} width={80} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" fill="#11A4CE" radius={[0, 4, 4, 0]} barSize={11} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(regiaoChartData)}
                </div>
              </div>

              {/* Faixa Etária */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Faixa Etária</h3>
                <div className="h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={faixaEtariaChartData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" horizontal={false} />
                      <XAxis type="number" stroke="#64748B" fontSize={9} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#64748B" fontSize={9} tickLine={false} width={85} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" fill="#38BDF8" radius={[0, 4, 4, 0]} barSize={11} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(faixaEtariaChartData)}
                </div>
              </div>

              {/* Gênero */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Gênero</h3>
                <div className="h-[210px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={generoChartData} cx="50%" cy="45%" innerRadius={42} outerRadius={62} paddingAngle={4} dataKey="value">
                        {generoChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" formatter={(value, entry: any) => <span className="text-slate-500 text-[10px] font-semibold">{value} ({entry.payload.percentage ?? 0}%)</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(generoChartData)}
                </div>
              </div>
            </div>
          </div>

          {/* THEMATIC SECTION 2: HÁBITOS DE SAÚDE */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-5 h-5 text-[#11A4CE]" />
              <h2 className="text-sm font-black text-slate-750 tracking-wider uppercase font-display">2. Hábitos, Cuidados &amp; Rotinas de Saúde</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Costuma Realizar exames */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Costuma Realizar Exames?</h3>
                <div className="h-[210px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={fazExamesChartData} cx="50%" cy="45%" innerRadius={42} outerRadius={62} paddingAngle={4} dataKey="value">
                        {fazExamesChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.name === "Sim" ? "#11A4CE" : "#64748B"} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" formatter={(value, entry: any) => <span className="text-slate-500 text-[10px] font-semibold">{value} ({entry.payload.percentage ?? 0}%)</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(fazExamesChartData)}
                </div>
              </div>

              {/* Frequência */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/45 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Frequência por Ano</h3>
                <div className="h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={frequenciaChartData} margin={{ top: 5, right: 10, left: -5, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" horizontal={false} />
                      <XAxis type="number" stroke="#64748B" fontSize={9} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#64748B" fontSize={8} tickLine={false} width={90} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" fill="#0B4D8C" radius={[0, 4, 4, 0]} barSize={11} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(frequenciaChartData)}
                </div>
              </div>

              {/* Motivação */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11a4ce]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Motivação para os Exames</h3>
                <div className="h-[210px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={motivacaoChartData} cx="50%" cy="40%" innerRadius={42} outerRadius={62} paddingAngle={4} dataKey="value">
                        {motivacaoChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend verticalAlign="bottom" height={40} iconType="circle" formatter={(value, entry: any) => <span className="text-slate-500 text-[10px] font-semibold leading-none truncate max-w-[90px] inline-block">{value} ({entry.payload.percentage ?? 0}%)</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(motivacaoChartData)}
                </div>
              </div>
            </div>
          </div>

          {/* THEMATIC SECTION 3: PLANOS & CONVÊNIOS */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-5 h-5 text-[#11A4CE]" />
              <h2 className="text-sm font-black text-slate-750 tracking-wider uppercase font-display">3. Saúde Suplementar, Planos &amp; Acordos</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Possui plano de saúde */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11a4ce]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Possui Plano de Saúde?</h3>
                <div className="h-[210px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={temPlanoChartData} cx="50%" cy="45%" innerRadius={42} outerRadius={62} paddingAngle={4} dataKey="value">
                        {temPlanoChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.name === "Sim" ? "#11A4CE" : "#64748B"} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" formatter={(value, entry: any) => <span className="text-slate-500 text-[10px] font-semibold">{value} ({entry.payload.percentage ?? 0}%)</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(temPlanoChartData)}
                </div>
              </div>

              {/* Plano de saúde mais frequente */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300 md:col-span-2">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Operadoras de Planos de Saúde com Maiores Menções</h3>
                <div className="h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={planosChartData} margin={{ top: 5, right: 10, left: -5, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" horizontal={false} />
                      <XAxis type="number" stroke="#64748B" fontSize={9} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#64748B" fontSize={8} tickLine={false} width={120} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" fill="#0B4D8C" radius={[0, 4, 4, 0]} barSize={11} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(planosChartData)}
                </div>
              </div>
            </div>
          </div>

          {/* THEMATIC SECTION 4: CONCORRÊNCIA & DECISÃO */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Flame className="w-5 h-5 text-[#11A4CE]" />
              <h2 className="text-sm font-black text-slate-750 tracking-wider uppercase font-display">4. Paisagem Competitiva, Critérios de Escolha &amp; Retenção</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Laboratório Atual */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Laboratório de Hábito (Local)</h3>
                <div className="h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={laboratoriosChartData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" horizontal={false} />
                      <XAxis type="number" stroke="#64748B" fontSize={9} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#64748B" fontSize={9} tickLine={false} width={90} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" fill="#818CF8" radius={[0, 4, 4, 0]} barSize={11} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(laboratoriosChartData)}
                </div>
              </div>

              {/* Critérios de Escolha */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Fatores na Escolha</h3>
                <div className="h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={criteriosChartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" horizontal={false} />
                      <XAxis type="number" stroke="#64748B" fontSize={9} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#64748B" fontSize={8} tickLine={false} width={105} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" fill="#11A4CE" radius={[0, 4, 4, 0]} barSize={11} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(criteriosChartData)}
                </div>
              </div>

              {/* Motivo Troca */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Gatilhos que causam Troca</h3>
                <div className="h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={trocaChartData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f8fafc" horizontal={false} />
                      <XAxis type="number" stroke="#64748B" fontSize={9} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#64748B" fontSize={8} tickLine={false} width={100} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" fill="#F43F5E" radius={[0, 4, 4, 0]} barSize={11} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(trocaChartData)}
                </div>
              </div>
            </div>
          </div>

          {/* THEMATIC SECTION 5: OPORTUNIDADES & CANAIS */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Truck className="w-5 h-5 text-[#11A4CE]" />
              <h2 className="text-sm font-black text-slate-750 tracking-wider uppercase font-display">5. Oportunidades de Canais, Facilidades &amp; Coleta</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Coleta domiciliar */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Interesse Coleta Domiciliar</h3>
                <div className="h-[210px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={interesseColetaChartData} cx="50%" cy="45%" innerRadius={42} outerRadius={62} paddingAngle={4} dataKey="value">
                        {interesseColetaChartData.map((entry, index) => {
                          let col = "#11A4CE"; // Sim
                          if (entry.name === "Não") col = "#64748B";
                          if (entry.name === "Talvez") col = "#FBBF24";
                          return <Cell key={`cell-${index}`} fill={col} />;
                        })}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" formatter={(value, entry: any) => <span className="text-slate-500 text-[10px] font-semibold">{value} ({entry.payload.percentage ?? 0}%)</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(interesseColetaChartData)}
                </div>
              </div>

              {/* Pacotes fechados */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Interesse em Pacotes de Exames</h3>
                <div className="h-[210px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={interessePacotesChartData} cx="50%" cy="45%" innerRadius={42} outerRadius={62} paddingAngle={4} dataKey="value">
                        {interessePacotesChartData.map((entry, index) => {
                          let col = "#10B981"; // Sim
                          if (entry.name === "Não") col = "#64748B";
                          if (entry.name === "Talvez") col = "#FBBF24";
                          return <Cell key={`cell-${index}`} fill={col} />;
                        })}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" formatter={(value, entry: any) => <span className="text-slate-500 text-[10px] font-semibold">{value} ({entry.payload.percentage ?? 0}%)</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(interessePacotesChartData)}
                </div>
              </div>

              {/* Canal agendamento */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-[#11A4CE]/40 transition-all duration-300">
                <h3 className="text-xs font-extrabold text-slate-400 tracking-wider uppercase mb-3">Forma Preferida de Agendamento</h3>
                <div className="h-[210px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={canalChartData} cx="50%" cy="45%" innerRadius={42} outerRadius={62} paddingAngle={4} dataKey="value">
                        {canalChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" formatter={(value, entry: any) => <span className="text-slate-500 text-[10px] font-semibold">{value} ({entry.payload.percentage ?? 0}%)</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 font-semibold border-t border-slate-100 pt-2 text-center bg-slate-50 p-2 rounded-lg truncate">
                  {getMajorityInsight(canalChartData)}
                </div>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* TABS CONTENT */}
      {activeTab === "demograficos" && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6 animate-fadeIn">
          {/* Região */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Região de Residência</h3>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={regiaoChartData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#64748B" 
                    fontSize={10} 
                    tickLine={false} 
                    width={110}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.4 }} />
                  <Bar dataKey="value" fill="#11A4CE" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Faixa Etária */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Distribuição por Faixa Etária</h3>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={faixaEtariaChartData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#64748B" 
                    fontSize={10} 
                    tickLine={false} 
                    width={110}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.4 }} />
                  <Bar dataKey="value" fill="#38BDF8" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Gênero */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Gênero dos Respondentes</h3>
            <div className="h-[280px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={generoChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {generoChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value, entry: any) => (
                      <span className="text-slate-600 text-[10px] md:text-xs font-semibold">
                        {value} ({entry.payload.percentage ?? 0}%)
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {activeTab === "habitos" && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6 animate-fadeIn">
          {/* Costuma Fazer Exames */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Costuma Realizar Exames?</h3>
            <div className="h-[280px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={fazExamesChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {fazExamesChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.name === "Sim" ? "#11A4CE" : "#64748B"} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value, entry: any) => (
                      <span className="text-slate-600 text-xs font-semibold">
                        {value} ({entry.payload.percentage ?? 0}%)
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Frequência */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Frequência de Exames por Ano</h3>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={frequenciaChartData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#64748B" 
                    fontSize={10} 
                    tickLine={false} 
                    width={110}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.4 }} />
                  <Bar dataKey="value" fill="#0B4D8C" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Motivação */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Motivação para os Exames</h3>
            <div className="h-[280px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={motivacaoChartData}
                    cx="50%"
                    cy="40%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {motivacaoChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend 
                    verticalAlign="bottom" 
                    height={48} 
                    iconType="circle"
                    formatter={(value, entry: any) => (
                      <span className="text-slate-605 text-[10px] font-semibold leading-tight block truncate max-w-[130px]">
                        {value} ({entry.payload.percentage ?? 0}%)
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {activeTab === "convenios" && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6 animate-fadeIn">
          {/* Possui Plano de Saúde */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Possui Plano de Saúde?</h3>
            <div className="h-[280px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={temPlanoChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {temPlanoChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.name === "Sim" ? "#11A4CE" : "#64748B"} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value, entry: any) => (
                      <span className="text-slate-600 text-xs font-semibold">
                        {value} ({entry.payload.percentage ?? 0}%)
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Convênios Frequentes */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300 lg:col-span-2">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Convênios Médicos Citados</h3>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={planosChartData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#64748B" 
                    fontSize={10} 
                    tickLine={false} 
                    width={140}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.4 }} />
                  <Bar dataKey="value" fill="#0B4D8C" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {activeTab === "concorrencia" && (
        <section className="space-y-6 mb-6 animate-fadeIn">
          {/* Fatores Escolha & Gatilhos Troca */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Fatores Escolha */}
              <div>
                <h3 className="text-xs font-extrabold text-slate-500 mb-2 tracking-wider uppercase">Fatores Vitais na Escolha de Laboratório</h3>
                <p className="text-xs text-slate-400 mb-4">% de menções totais (Múltipla Escolha)</p>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={criteriosChartData}
                      margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                      <XAxis 
                        type="number" 
                        stroke="#64748B" 
                        fontSize={10} 
                        tickLine={false} 
                        domain={[0, 100]}
                        tickFormatter={(val) => `${val}%`}
                      />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        stroke="#64748B" 
                        fontSize={10} 
                        tickLine={false} 
                        width={170}
                      />
                      <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.4 }} />
                      <Bar dataKey="value" fill="#11A4CE" radius={[0, 4, 4, 0]} barSize={14}>
                        {criteriosChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={index === 0 ? "#11A4CE" : "#38bdf8"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Gatilhos de Troca */}
              <div>
                <h3 className="text-xs font-extrabold text-slate-500 mb-2 tracking-wider uppercase">Gatilhos que Fariam Trocar de Laboratório</h3>
                <p className="text-xs text-slate-400 mb-4">% de menções totais (Oportunidades de captação)</p>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                       layout="vertical"
                       data={trocaChartData}
                       margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                      <XAxis 
                        type="number" 
                        stroke="#64748B" 
                        fontSize={10} 
                        tickLine={false} 
                        domain={[0, 100]}
                        tickFormatter={(val) => `${val}%`}
                      />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        stroke="#64748B" 
                        fontSize={10} 
                        tickLine={false} 
                        width={170}
                      />
                      <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.4 }} />
                      <Bar dataKey="value" fill="#F43F5E" radius={[0, 4, 4, 0]} barSize={14}>
                        {trocaChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={index === 0 ? "#f43f5e" : "#fda4af"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Laboratórios Concorrentes */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Laboratórios Mais Citados</h3>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={laboratoriosChartData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#64748B" 
                    fontSize={10} 
                    tickLine={false} 
                    width={150}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.4 }} />
                  <Bar dataKey="value" fill="#818CF8" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {activeTab === "oportunidades" && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6 animate-fadeIn">
          {/* Coleta Domiciliar */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Interesse em Coleta Domiciliar</h3>
            <div className="h-[280px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={interesseColetaChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {interesseColetaChartData.map((entry, index) => {
                      let col = "#11A4CE"; // Sim
                      if (entry.name === "Não") col = "#64748B";
                      if (entry.name === "Talvez") col = "#FBBF24";
                      return <Cell key={`cell-${index}`} fill={col} stroke="#ffffff" strokeWidth={2} />;
                    })}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value, entry: any) => (
                      <span className="text-slate-600 text-xs font-semibold">
                        {value} ({entry.payload.percentage ?? 0}%)
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pacotes de Exames */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Interesse em Pacotes Fechados</h3>
            <div className="h-[280px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={interessePacotesChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {interessePacotesChartData.map((entry, index) => {
                      let col = "#34D399"; // Sim (Emerald)
                      if (entry.name === "Não") col = "#64748B";
                      if (entry.name === "Talvez") col = "#FBBF24";
                      return <Cell key={`cell-${index}`} fill={col} stroke="#ffffff" strokeWidth={2} />;
                    })}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value, entry: any) => (
                      <span className="text-slate-600 text-xs font-semibold">
                        {value} ({entry.payload.percentage ?? 0}%)
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Canal de Agendamento */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all duration-300">
            <h3 className="text-xs font-extrabold text-slate-500 mb-4 tracking-wider uppercase">Canal Preferido de Agendamento</h3>
            <div className="h-[280px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={canalChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {canalChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value, entry: any) => (
                      <span className="text-slate-605 text-xs font-semibold">
                        {value} ({entry.payload.percentage ?? 0}%)
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {activeTab === "sugestoes" && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6 animate-fadeIn">
          {/* Themes Chart (Bar Chart) */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs lg:col-span-1 border-t-4 border-t-[#11A4CE]">
            <h3 className="text-xs font-extrabold text-[#11A4CE] mb-1 tracking-wider uppercase">ANÁLISE DE MAIOR INTERESSE</h3>
            <h4 className="text-sm font-bold text-slate-805 mb-3">Principais Temas Identificados nas Sugestões</h4>
            <p className="text-slate-500 text-xs mb-4">Temas classificados por proximidade de palavras-chave nas respostas de sugestão.</p>
            <div className="h-[350px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={sugestoesChartData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={10} tickLine={false} tickFormatter={(val) => `${val}%`} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#64748B" 
                    fontSize={10} 
                    tickLine={false} 
                    width={140}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.4 }} />
                  <Bar dataKey="value" fill="#11A4CE" radius={[0, 4, 4, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            
            <div className="mt-6 bg-slate-50 border border-slate-200/60 rounded-xl p-4 text-xs space-y-2">
              <p className="font-bold text-slate-705">💡 Insight Qualitativo Central:</p>
              <p className="text-slate-550 leading-relaxed">
                A esmagadora maioria dos pacientes clama por duas frentes de valor imediato: parcerias sólidas de planos de saúde (liderado por <strong className="text-[#0B4D8C]">Unimed Natal</strong>), e um <strong className="text-[#0B4D8C]">atendimento genuinamente humanizado e acolhedor</strong> nas unidades físicas e canais digitais.
              </p>
            </div>
          </div>

          {/* Individual suggestions list explorer */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs lg:col-span-2 border-t-4 border-t-[#0B4D8C]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <div>
                <h3 className="text-xs font-extrabold text-slate-500 tracking-wider uppercase">Fatos &amp; Verbatins</h3>
                <h4 className="text-sm font-bold text-slate-805">Explorador de Recomendações dos Respondentes</h4>
              </div>
              <span className="bg-[#11A4CE]/10 border border-[#11A4CE]/20 text-[#11A4CE] text-xs px-2.5 py-1 rounded-full font-bold">
                {responses.filter(r => r.sugestao.trim()).length} depoimentos registrados
              </span>
            </div>

            {/* Scrollable verbatim box */}
            <div className="space-y-4 max-h-[510px] overflow-y-auto pr-2">
              {responses.filter(r => r.sugestao.trim()).map((res, i) => {
                const sLower = res.sugestao.toLowerCase();
                const tags = [];
                if (sLower.includes("unimed") || sLower.includes("plano") || sLower.includes("convenio") || sLower.includes("convênio")) tags.push({ label: "Convênio", color: "bg-teal-50 border-teal-200 text-teal-700" });
                if (sLower.includes("atend") || sLower.includes("humaniz") || sLower.includes("atencio") || sLower.includes("atenção")) tags.push({ label: "Atendimento", color: "bg-blue-50 border-blue-200 text-blue-700" });
                if (sLower.includes("preço") || sLower.includes("preco") || sLower.includes("barat") || sLower.includes("combo")) tags.push({ label: "Preço Justo", color: "bg-emerald-50 border-emerald-200 text-emerald-700" });
                if (sLower.includes("domiciliar") || sLower.includes("casa")) tags.push({ label: "Coleta Domiciliar", color: "bg-amber-50 border-amber-200 text-amber-700" });
                if (sLower.includes("rapidez") || sLower.includes("rápido") || sLower.includes("rapido") || sLower.includes("resultado")) tags.push({ label: "Agilidade", color: "bg-rose-50 border-rose-200 text-rose-700" });

                return (
                  <div key={res.id || i} className="bg-slate-50/50 hover:bg-slate-50 border border-slate-150 p-4 rounded-xl transition-all relative">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 bg-[#11A4CE]/11 text-[#11A4CE] rounded-full flex items-center justify-center text-xs font-bold font-display">
                          {res.nome ? res.nome.charAt(0).toUpperCase() : "?"}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-800">{res.nome || "Respondente Anônimo"}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{res.regiao} • {res.faixa_etaria}</p>
                        </div>
                      </div>
                      
                      <div className="flex flex-wrap gap-1">
                        {tags.map((tag, idx) => (
                          <span key={idx} className={`text-[9px] px-2 py-0.5 rounded-md border font-extrabold ${tag.color}`}>
                            {tag.label}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-slate-650 leading-relaxed italic bg-white p-3 rounded-lg border border-slate-100/80 font-medium whitespace-pre-line text-justify shadow-xs">
                      "{res.sugestao.trim()}"
                    </p>
                    {res.telefone && (
                      <p className="text-[10px] text-slate-450 text-right mt-2 font-mono font-medium">
                        Contato: {res.telefone}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 5 — STRATEGIC INSIGHTS PANEL (full-width) */}
      <section className="mb-6">
        <InsightsPanel responses={responses} summary={summary} />
      </section>

      {/* SECTION 6 — RESPONSES TABLE (collapsible, bottom) */}
      <section>
        <ResponsesTable responses={responses} />
      </section>

    </div>
  );
}
