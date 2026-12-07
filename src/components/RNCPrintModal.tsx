import React from 'react';
import { 
  X, 
  Printer, 
  Download, 
  AlertTriangle, 
  CheckCircle2, 
  Calendar, 
  Building2, 
  Container, 
  DollarSign, 
  FileText,
  ShieldCheck,
  Hash
} from 'lucide-react';
import { NonConformanceReport, RNC_STATUS_MAP } from '../types/rnc';

interface RNCPrintModalProps {
  report: NonConformanceReport | null;
  isOpen: boolean;
  onClose: () => void;
  logoUrl?: string | null;
}

export function RNCPrintModal({ report, isOpen, onClose, logoUrl }: RNCPrintModalProps) {
  if (!isOpen || !report) return null;

  const statusConfig = RNC_STATUS_MAP[report.status] || RNC_STATUS_MAP.aberta;
  const margin = (report.clientCost || 0) - (report.supplierCost || 0);

  const formatBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      const [year, month, day] = dateStr.split('-');
      if (year && month && day) return `${day}/${month}/${year}`;
      return dateStr;
    } catch {
      return dateStr || '—';
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-slate-950/80 backdrop-blur-sm print:p-0 print:bg-white print:static print:inset-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:border-none print:rounded-none">
        
        {/* Top Control Bar - Hidden when printing */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Emissão de RNC: {report.reportNumber}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Visualização oficial formatada para emissão e impressão
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-8 sm:p-12 overflow-y-auto space-y-8 bg-white text-slate-900 print:p-6 print:overflow-visible print:text-black">
          
          {/* Header */}
          <div className="border-b-2 border-slate-900 pb-6 flex items-start justify-between gap-6">
            <div className="flex items-center gap-4">
              {logoUrl ? (
                <img src={logoUrl} alt="OEG Logo" className="h-16 w-auto object-contain" />
              ) : (
                <div className="h-14 w-28 bg-slate-900 text-white rounded-xl flex items-center justify-center font-black text-lg tracking-wider">
                  OEG
                </div>
              )}
              <div>
                <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                  Relatório de Não Conformidade
                </h1>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-0.5">
                  OEG Offshore - Sistema de Gestão da Qualidade & Operações
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                Nº do Relatório
              </span>
              <div className="text-2xl font-black font-mono text-rose-600 bg-rose-50 px-4 py-1.5 rounded-xl border border-rose-200 inline-block mt-1">
                {report.reportNumber}
              </div>
            </div>
          </div>

          {/* Quick Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
            <div>
              <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">Cliente</span>
              <span className="font-black text-slate-900 text-sm mt-0.5 block">{report.client || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">Status Atual</span>
              <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wide bg-slate-200 text-slate-800">
                {statusConfig.label}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">Data de Abertura</span>
              <span className="font-bold text-slate-900 text-sm mt-0.5 block">{formatDate(report.openDate)}</span>
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">Data de Encerramento</span>
              <span className="font-bold text-slate-900 text-sm mt-0.5 block">{formatDate(report.closeDate)}</span>
            </div>
          </div>

          {/* Equipment Details Box */}
          <div className="border border-slate-200 rounded-2xl p-5 bg-white">
            <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
              <Container className="w-4 h-4 text-blue-600" />
              Identificação do Equipamento
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Modelo do Equipamento</span>
                <span className="text-base font-extrabold text-slate-900 mt-1 block">
                  {report.equipmentModel || 'Não especificado'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Número de Série / TAG</span>
                <span className="text-base font-extrabold font-mono text-slate-900 mt-1 block">
                  {report.serialNumber || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Damage Description */}
          <div className="border-2 border-rose-100 rounded-2xl p-5 bg-rose-50/40">
            <h4 className="text-xs font-black uppercase tracking-widest text-rose-700 mb-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              Descrição Detalhada do Dano Encontrado
            </h4>
            <p className="text-sm text-slate-800 leading-relaxed font-medium whitespace-pre-wrap">
              {report.damageDescription || 'Nenhum dano detalhado registrado.'}
            </p>
          </div>

          {/* Root Cause & Corrective Action (if registered) */}
          {(report.rootCause || report.correctiveAction) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {report.rootCause && (
                <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50">
                  <h5 className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">
                    Causa Raiz / Análise Técnica
                  </h5>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {report.rootCause}
                  </p>
                </div>
              )}
              {report.correctiveAction && (
                <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50">
                  <h5 className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">
                    Ação Corretiva / Reparo
                  </h5>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {report.correctiveAction}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Financial Breakdown Table */}
          <div className="border border-slate-300 rounded-2xl overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3 flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                Controle Financeiro de Custos
              </h4>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Valores em Reais (BRL)
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 font-black uppercase text-slate-600 text-[10px] tracking-wider">
                  <th className="py-3 px-5">Categoria de Custo</th>
                  <th className="py-3 px-5 text-right">Valor Registrado</th>
                  <th className="py-3 px-5">Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-medium">
                <tr>
                  <td className="py-3 px-5 font-bold text-slate-800">
                    Custo Fornecedor x Empresa
                  </td>
                  <td className="py-3 px-5 text-right font-mono font-bold text-rose-700 text-sm">
                    {formatBRL(report.supplierCost)}
                  </td>
                  <td className="py-3 px-5 text-slate-500">
                    Custo desembolsado pela OEG junto aos prestadores / fornecedores
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-5 font-bold text-slate-800">
                    Custo Empresa x Cliente
                  </td>
                  <td className="py-3 px-5 text-right font-mono font-bold text-emerald-700 text-sm">
                    {formatBRL(report.clientCost)}
                  </td>
                  <td className="py-3 px-5 text-slate-500">
                    Valor faturado / repassado ao cliente responsável
                  </td>
                </tr>
                <tr className="bg-slate-50 font-black">
                  <td className="py-3.5 px-5 uppercase tracking-wider text-slate-900">
                    Saldo Financeiro / Margem (Cliente - Fornecedor)
                  </td>
                  <td className={`py-3.5 px-5 text-right font-mono text-base font-black ${margin >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {formatBRL(margin)}
                  </td>
                  <td className="py-3.5 px-5 text-slate-600 font-semibold">
                    {margin >= 0 ? 'Resultado positivo / coberto' : 'Déficit no custo de reparo'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Notes */}
          {report.notes && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-600">
              <span className="font-black uppercase text-slate-400 text-[10px] tracking-wider block mb-1">
                Observações Adicionais:
              </span>
              <p className="whitespace-pre-wrap">{report.notes}</p>
            </div>
          )}

          {/* Signature & Sign-off Fields */}
          <div className="pt-8 mt-8 border-t-2 border-slate-200 grid grid-cols-2 gap-12 text-center">
            <div>
              <div className="border-b border-slate-400 h-16 flex items-end justify-center pb-1">
                <span className="text-xs font-black text-slate-800">{report.userName || report.responsible || 'Responsável Técnico OEG'}</span>
              </div>
              <p className="text-[11px] font-black uppercase text-slate-500 tracking-wider mt-2">
                Emissão & Inspeção Técnica (OEG)
              </p>
              <p className="text-[10px] text-slate-400">Data: {formatDate(report.openDate)}</p>
            </div>

            <div>
              <div className="border-b border-slate-400 h-16 flex items-end justify-center pb-1">
                <span className="text-xs font-black text-slate-400">Assinatura / Carimbo</span>
              </div>
              <p className="text-[11px] font-black uppercase text-slate-500 tracking-wider mt-2">
                Aprovação do Cliente / Inspetor
              </p>
              <p className="text-[10px] text-slate-400">Cliente: {report.client || '—'}</p>
            </div>
          </div>

          {/* Document Footer */}
          <div className="pt-6 text-center text-[10px] text-slate-400 uppercase tracking-widest border-t border-slate-100">
            Documento emitido eletronicamente pelo Sistema OPS Control OEG • RNC Nº {report.reportNumber}
          </div>

        </div>

      </div>
    </div>
  );
}
