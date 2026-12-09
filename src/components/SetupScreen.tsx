import React, { useState } from "react";
import { Copy, Link2, FileSpreadsheet, Eye, HelpCircle, CheckCircle2 } from "lucide-react";
import Logo from "./Logo";

interface SetupScreenProps {
  onSaveUrl: (url: string) => void;
  onUseFallback: () => void;
  initialUrl?: string;
  isEnvActive?: boolean;
}

export default function SetupScreen({ onSaveUrl, onUseFallback, initialUrl = "", isEnvActive = false }: SetupScreenProps) {
  const [urlInput, setUrlInput] = useState(initialUrl);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (urlInput.trim()) {
      onSaveUrl(urlInput.trim());
    }
  };

  return (
    <div className="max-w-3xl mx-auto my-12 p-6 md:p-8 bg-white border border-slate-200/80 rounded-2xl shadow-sm text-slate-700">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-slate-100">
        <Logo className="h-12 md:h-14" lightText={false} />
        <div className="text-left sm:text-right">
          <p className="text-xs uppercase font-extrabold text-[#11A4CE] tracking-wider">
            Painel Executivo de BI
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Módulo de Configuração de Dados
          </p>
        </div>
      </div>

      {isEnvActive && (
        <div className="mb-6 p-4 bg-sky-50/70 border border-[#11A4CE]/25 rounded-xl flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#11A4CE] mt-0.5 shrink-0" />
          <div>
            <h4 className="text-[#0B4D8C] font-bold text-sm">Variável de ambiente ativa!</h4>
            <p className="text-slate-600 text-xs mt-1 leading-relaxed">
              O servidor já possui uma URL padrão configurada através da variável <code className="bg-slate-100 text-sky-700 border border-slate-200/60 px-1 py-0.5 rounded font-mono">SHEET_CSV_URL</code>. Você pode substituir esta URL na caixa abaixo se preferir testar outra planilha.
            </p>
          </div>
        </div>
      )}

      {/* Instructions card */}
      <div className="bg-slate-50/70 rounded-xl p-5 mb-8 border border-slate-200/60">
        <h3 className="text-slate-800 font-bold text-sm mb-3 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[#11A4CE]" />
          Como obter a URL do Google Sheets no formato CSV?
        </h3>
        
        <ol className="list-decimal list-inside space-y-2 text-xs text-slate-600 md:text-sm pl-1">
          <li className="leading-relaxed">Abra sua planilha de respostas no <strong className="text-slate-800">Google Sheets</strong>.</li>
          <li className="leading-relaxed">Clique no menu <strong className="text-slate-800">Arquivo &rarr; Compartilhar &rarr; Publicar na web</strong>.</li>
          <li className="leading-relaxed">No painel que abrir, selecione a aba com as respostas (geralmente <strong className="text-slate-800 font-bold">"Respostas do Formulário 1"</strong>) e mude o formato de "Página da Web" para <strong className="text-[#11A4CE] font-bold underline">Valores separados por vírgulas (.csv)</strong>.</li>
          <li className="leading-relaxed">Clique em <strong className="text-slate-800 font-bold">Publicar</strong>, confirme e copie o link gerado pelo Google Sheets.</li>
        </ol>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="csv-url" className="text-xs md:text-sm font-semibold text-slate-700 block mb-2">
            Link da Planilha (CSV) do Google Sheets
          </label>
          <div className="relative">
            <Link2 className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" />
            <input
              id="csv-url"
              type="url"
              placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 py-2.5 text-sm text-slate-850 focus:outline-none focus:bg-white focus:border-[#11A4CE] placeholder-slate-400 transition-all"
              required
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-3">
          <button
            type="submit"
            className="flex-1 bg-[#11A4CE] hover:bg-[#0ea5e9] text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all shadow-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Conectar Planilha de Respostas
          </button>
          
          <button
            type="button"
            onClick={onUseFallback}
            className="bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold px-5 py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <Eye className="w-4 h-4 text-[#11A4CE]" />
            Ver Dados de Demonstração (Natal, RN)
          </button>
        </div>
      </form>

      <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-slate-400">
        <div>
          <span>Nota: Os dados enviados permanecem seguros no seu navegador.</span>
        </div>
        <div className="flex items-center gap-1">
          <span>Desenvolvido para</span>
          <span className="text-[#11A4CE] font-bold">Laboratório Prime Potengi</span>
        </div>
      </div>
    </div>
  );
}
