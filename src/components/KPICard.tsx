import React from "react";
import { ArrowUpRight } from "lucide-react";

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  trend?: string;
}

export default function KPICard({ title, value, subtitle, icon, trend }: KPICardProps) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm hover:border-[#11A4CE]/40 hover:shadow-md transition-all duration-300 group">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500 group-hover:text-slate-700 transition-colors">
            {title}
          </p>
          <h3 className="text-3xl font-display font-bold text-slate-900 mt-1 tracking-tight">
            {value}
          </h3>
        </div>
        <div className="p-3 bg-slate-100/80 rounded-lg text-[#11A4CE] group-hover:bg-[#11A4CE]/10 transition-colors">
          {icon}
        </div>
      </div>
      
      <div className="flex items-center gap-1.5 mt-4 pt-3 border-t border-slate-100">
        <ArrowUpRight className="text-[#11A4CE] w-4 h-4 shrink-0" />
        <span className="text-xs text-[#11A4CE] font-semibold">{trend || "Tendência Alta"}</span>
        <span className="text-xs text-slate-400 truncate">• {subtitle}</span>
      </div>
    </div>
  );
}
