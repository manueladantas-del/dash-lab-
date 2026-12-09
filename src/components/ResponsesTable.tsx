import React, { useState, useMemo } from "react";
import { 
  ChevronDown, ChevronUp, Search, Download, ArrowUpDown, 
  User, MapPin, Calendar, Shield, Award, PhoneCall, ListFilter 
} from "lucide-react";
import { SurveyResponse } from "../types";

interface ResponsesTableProps {
  responses: SurveyResponse[];
}

type SortField = "timestamp" | "nome" | "regiao" | "faixa_etaria" | "qual_plano" | "laboratorio_atual" | "canal_agendamento";
type SortOrder = "asc" | "desc";

export default function ResponsesTable({ responses }: ResponsesTableProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("timestamp");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const itemsPerPage = 10;

  // Search logic (looks across name, region, laboratory, health plan, suggestions, telephone, gender)
  const filteredResponses = useMemo(() => {
    return responses.filter((res) => {
      const term = searchTerm.toLowerCase();
      return (
        res.nome.toLowerCase().includes(term) ||
        res.regiao.toLowerCase().includes(term) ||
        res.laboratorio_atual.toLowerCase().includes(term) ||
        res.qual_plano.toLowerCase().includes(term) ||
        res.canal_agendamento.toLowerCase().includes(term) ||
        res.faixa_etaria.toLowerCase().includes(term) ||
        res.telefone.toLowerCase().includes(term) ||
        res.sugestao.toLowerCase().includes(term)
      );
    });
  }, [responses, searchTerm]);

  // Sort logic
  const sortedResponses = useMemo(() => {
    const list = [...filteredResponses];
    list.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      // Handle simple string checks
      if (typeof valA === "string") {
        valA = valA.toLowerCase();
        valB = (valB as string).toLowerCase();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
    return list;
  }, [filteredResponses, sortField, sortOrder]);

  // Paginated items
  const paginatedResponses = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedResponses.slice(start, start + itemsPerPage);
  }, [sortedResponses, currentPage]);

  const totalPages = Math.ceil(sortedResponses.length / itemsPerPage) || 1;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
    setCurrentPage(1);
  };

  // CSV Exporter client-side
  const handleExportCSV = () => {
    if (responses.length === 0) return;

    // Headers in Portuguese
    const headers = [
      "Carimbo de data/hora",
      "Gênero",
      "Faixa Etária",
      "Região",
      "Frequência de Exames",
      "Plano de Saúde",
      "Laboratório Atual",
      "Interesse Coleta Domiciliar",
      "Interesse Pacotes",
      "Canal de Agendamento",
      "Nome",
      "Telefone",
      "Sugestões"
    ];

    const csvRows = [headers.join(",")];

    responses.forEach(res => {
      const row = [
        `"${res.timestamp.replace(/"/g, '""')}"`,
        `"${res.genero.replace(/"/g, '""')}"`,
        `"${res.faixa_etaria.replace(/"/g, '""')}"`,
        `"${res.regiao.replace(/"/g, '""')}"`,
        `"${res.frequencia.replace(/"/g, '""')}"`,
        `"${res.qual_plano.replace(/"/g, '""')}"`,
        `"${res.laboratorio_atual.replace(/"/g, '""')}"`,
        `"${res.interesse_coleta_domiciliar.replace(/"/g, '""')}"`,
        `"${res.interesse_pacotes.replace(/"/g, '""')}"`,
        `"${res.canal_agendamento.replace(/"/g, '""')}"`,
        `"${res.nome.replace(/"/g, '""')}"`,
        `"${res.telefone.replace(/"/g, '""')}"`,
        `"${res.sugestao.replace(/"/g, '""')}"`
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + csvRows.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "lab_prime_potengi_pesquisa_mercado.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-slate-500" />;
    return sortOrder === "asc" ? (
      <ChevronUp className="w-3.5 h-3.5 text-[#11A4CE]" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-[#11A4CE]" />
    );
  };

  return (
    <div className="bg-white border border-slate-200/85 rounded-xl overflow-hidden shadow-sm">
      {/* Header bar */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="p-5 flex items-center justify-between border-b border-slate-100 hover:bg-[#11A4CE]/5 transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center gap-2.5">
          <ListFilter className="w-5 h-5 text-[#11A4CE]" />
          <div>
            <h3 className="text-base font-bold text-slate-850 tracking-tight">Tabela de Respostas Brutas</h3>
            <p className="text-slate-500 text-xs">
              {filteredResponses.length} de {responses.length} respondentes filtrados • Exibição paginada
            </p>
          </div>
        </div>
        <button className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors">
          {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </button>
      </div>

      {/* Expandable Box */}
      {isOpen && (
        <div className="p-5">
          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center mb-5">
            {/* Search inputs */}
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-400" />
              <input
                type="text"
                placeholder="Pesquisar por nome, região, laboratório, plano..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#11A4CE] transition-all"
              />
            </div>

            {/* Export action */}
            <button
              onClick={handleExportCSV}
              className="w-full sm:w-auto bg-[#11A4CE]/10 hover:bg-[#11A4CE]/20 border border-[#11A4CE]/30 text-[#11A4CE] font-bold px-4 py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar para CSV
            </button>
          </div>

          {/* Table Container */}
          <div className="overflow-x-auto rounded-lg border border-slate-250 bg-white">
            <table className="w-full text-left border-collapse whitespace-nowrap text-xs md:text-sm">
              <thead className="bg-slate-50 text-slate-550 font-bold border-b border-slate-150">
                <tr>
                  <th 
                    onClick={() => handleSort("timestamp")}
                    className="p-3 cursor-pointer hover:bg-slate-100 group transition-colors text-slate-600 font-semibold text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Data</span>
                      {getSortIcon("timestamp")}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("nome")}
                    className="p-3 cursor-pointer hover:bg-slate-100 group transition-colors text-slate-600 font-semibold text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Nome</span>
                      {getSortIcon("nome")}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("regiao")}
                    className="p-3 cursor-pointer hover:bg-slate-100 group transition-colors text-slate-600 font-semibold text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Região</span>
                      {getSortIcon("regiao")}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("faixa_etaria")}
                    className="p-3 cursor-pointer hover:bg-slate-100 group transition-colors text-slate-600 font-semibold text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Faixa Etária</span>
                      {getSortIcon("faixa_etaria")}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("qual_plano")}
                    className="p-3 cursor-pointer hover:bg-slate-100 group transition-colors text-slate-600 font-semibold text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Plano de Saúde</span>
                      {getSortIcon("qual_plano")}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("laboratorio_atual")}
                    className="p-3 cursor-pointer hover:bg-slate-100 group transition-colors text-slate-600 font-semibold text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Laboratório Atual</span>
                      {getSortIcon("laboratorio_atual")}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort("canal_agendamento")}
                    className="p-3 cursor-pointer hover:bg-slate-100 group transition-colors text-slate-600 font-semibold text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Preferência Canal</span>
                      {getSortIcon("canal_agendamento")}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedResponses.map((res) => (
                  <tr 
                    key={res.id}
                    className="hover:bg-slate-50/80 text-slate-600 transition-colors"
                  >
                    <td className="p-3 font-mono text-slate-400 font-light text-xs">
                      {res.timestamp}
                    </td>
                    <td className="p-3 font-medium text-slate-800 max-w-[200px] truncate">
                      {res.nome}
                      {res.telefone && (
                        <span className="block text-[11px] font-mono text-slate-400 mt-0.5">
                          {res.telefone}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-600">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{res.regiao}</span>
                      </div>
                    </td>
                    <td className="p-3 text-slate-600">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{res.faixa_etaria}</span>
                      </div>
                    </td>
                    <td className="p-3 text-slate-600">
                      <div className="flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className={res.qual_plano.includes("Particular") ? "text-slate-400" : "text-slate-700 font-medium"}>
                          {res.qual_plano}
                        </span>
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className={(res.laboratorio_atual === "Lab Prime Potengi" || res.laboratorio_atual === "Laboratório Prime Potengi" || res.laboratorio_atual.includes("Prime")) ? "text-[#11A4CE] font-bold" : "text-slate-600"}>
                          {res.laboratorio_atual}
                        </span>
                      </div>
                    </td>
                    <td className="p-3 text-slate-600">
                      <div className="flex items-center gap-1">
                        <PhoneCall className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{res.canal_agendamento}</span>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredResponses.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-400 text-sm">
                      Nenhum correspondente filtrado. Tente pesquisar por outros termos.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filteredResponses.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-5 pt-4 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                Página <strong className="text-slate-800 font-semibold">{currentPage}</strong> de <strong className="text-slate-800 font-semibold">{totalPages}</strong> • Mostrando {paginatedResponses.length} resultados nesta página
              </span>
              
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="bg-slate-50 border border-slate-205 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-slate-50 text-slate-600 px-3 py-1.5 rounded-lg transition-colors cursor-pointer font-medium"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="bg-slate-50 border border-slate-205 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-slate-50 text-slate-600 px-3 py-1.5 rounded-lg transition-colors cursor-pointer font-medium"
                >
                  Próximo
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
