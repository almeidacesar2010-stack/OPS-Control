import React, { useState, useMemo } from 'react';
import { 
  FileWarning, 
  Plus, 
  Search, 
  Filter, 
  Calendar, 
  Building2, 
  Container, 
  DollarSign, 
  Printer, 
  Edit, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Check, 
  X, 
  Download, 
  LayoutGrid, 
  List, 
  TrendingUp, 
  TrendingDown,
  ShieldAlert,
  Eye,
  Hash,
  ArrowUpDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { NonConformanceReport, RNCStatus, RNC_STATUS_MAP, getNextRNCNumber } from '../types/rnc';
import { FleetEquipment } from '../types/fleet';
import { Client, UserRole } from '../types';
import { RNCModal } from './RNCModal';
import { RNCPrintModal } from './RNCPrintModal';

interface RNCManagementProps {
  reports: NonConformanceReport[];
  fleetEquipments?: FleetEquipment[];
  clients?: Client[];
  userRole: UserRole;
  currentUserId?: string;
  currentUserName?: string;
  canDelete: boolean;
  logoUrl?: string | null;
  onSaveReport: (report: Partial<NonConformanceReport>, id?: string) => Promise<void>;
  onDeleteReport: (id: string, reportNumber: string) => Promise<void>;
  onRequestDelete?: (itemType: string, itemId: string, itemCollection: string, itemName: string) => void;
}

export function RNCManagement({
  reports,
  fleetEquipments = [],
  clients = [],
  userRole,
  currentUserId,
  currentUserName,
  canDelete,
  logoUrl,
  onSaveReport,
  onDeleteReport,
  onRequestDelete
}: RNCManagementProps) {
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [editingReport, setEditingReport] = useState<NonConformanceReport | null>(null);
  const [selectedReportForPrint, setSelectedReportForPrint] = useState<NonConformanceReport | null>(null);

  // Filters state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RNCStatus>('all');
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [sortBy, setSortBy] = useState<'date' | 'number' | 'clientCost' | 'supplierCost'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Deletion confirm state
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Unique clients and models for filter dropdowns
  const availableClients = useMemo(() => {
    const set = new Set<string>();
    reports.forEach(r => {
      if (r.client) set.add(r.client.trim());
    });
    return Array.from(set).sort();
  }, [reports]);

  const availableModels = useMemo(() => {
    const set = new Set<string>();
    reports.forEach(r => {
      if (r.equipmentModel) set.add(r.equipmentModel.trim());
    });
    return Array.from(set).sort();
  }, [reports]);

  // Filtered & Sorted reports
  const filteredReports = useMemo(() => {
    return reports
      .filter(r => {
        // Status filter
        if (statusFilter !== 'all' && r.status !== statusFilter) {
          return false;
        }
        // Client filter
        if (clientFilter !== 'all' && r.client?.toUpperCase() !== clientFilter.toUpperCase()) {
          return false;
        }
        // Model filter
        if (modelFilter !== 'all' && r.equipmentModel !== modelFilter) {
          return false;
        }
        // Search term
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchNumber = r.reportNumber?.toLowerCase().includes(q);
          const matchClient = r.client?.toLowerCase().includes(q);
          const matchModel = r.equipmentModel?.toLowerCase().includes(q);
          const matchSerial = r.serialNumber?.toLowerCase().includes(q);
          const matchDamage = r.damageDescription?.toLowerCase().includes(q);
          return matchNumber || matchClient || matchModel || matchSerial || matchDamage;
        }
        return true;
      })
      .sort((a, b) => {
        let comp = 0;
        if (sortBy === 'date') {
          comp = (a.openDate || '').localeCompare(b.openDate || '');
        } else if (sortBy === 'number') {
          comp = (a.reportNumber || '').localeCompare(b.reportNumber || '');
        } else if (sortBy === 'clientCost') {
          comp = (a.clientCost || 0) - (b.clientCost || 0);
        } else if (sortBy === 'supplierCost') {
          comp = (a.supplierCost || 0) - (b.supplierCost || 0);
        }
        return sortOrder === 'desc' ? -comp : comp;
      });
  }, [reports, statusFilter, clientFilter, modelFilter, searchTerm, sortBy, sortOrder]);

  // Overall KPIs
  const kpis = useMemo(() => {
    let total = reports.length;
    let abertas = 0;
    let encerradas = 0;
    let emAndamento = 0;
    let totalSupplierCost = 0;
    let totalClientCost = 0;

    reports.forEach(r => {
      if (r.status === 'aberta') abertas++;
      else if (r.status === 'encerrada') encerradas++;
      else if (r.status !== 'cancelada') emAndamento++;

      totalSupplierCost += (r.supplierCost || 0);
      totalClientCost += (r.clientCost || 0);
    });

    const netMargin = totalClientCost - totalSupplierCost;

    return {
      total,
      abertas,
      emAndamento,
      encerradas,
      totalSupplierCost,
      totalClientCost,
      netMargin
    };
  }, [reports]);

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

  // Quick close action
  const handleQuickClose = async (report: NonConformanceReport) => {
    const today = new Date().toISOString().split('T')[0];
    try {
      setIsActionLoading(true);
      await onSaveReport({
        ...report,
        status: 'encerrada',
        closeDate: report.closeDate || today
      }, report.id);
    } catch (err) {
      console.error('Error quick closing RNC:', err);
    } finally {
      setIsActionLoading(false);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredReports.length === 0) return;

    const headers = [
      'Numero_Relatorio',
      'Cliente',
      'Modelo_Equipamento',
      'Numero_Serie',
      'Status',
      'Data_Abertura',
      'Data_Encerramento',
      'Custo_Fornecedor_R$',
      'Custo_Cliente_R$',
      'Saldo_Margem_R$',
      'Descricao_Dano',
      'Acao_Corretiva'
    ];

    const rows = filteredReports.map(r => [
      `"${r.reportNumber || ''}"`,
      `"${(r.client || '').replace(/"/g, '""')}"`,
      `"${(r.equipmentModel || '').replace(/"/g, '""')}"`,
      `"${(r.serialNumber || '').replace(/"/g, '""')}"`,
      `"${RNC_STATUS_MAP[r.status]?.label || r.status}"`,
      `"${r.openDate || ''}"`,
      `"${r.closeDate || ''}"`,
      `"${(r.supplierCost || 0).toFixed(2)}"`,
      `"${(r.clientCost || 0).toFixed(2)}"`,
      `"${((r.clientCost || 0) - (r.supplierCost || 0)).toFixed(2)}"`,
      `"${(r.damageDescription || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
      `"${(r.correctiveAction || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `relatorios_rnc_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8">
      
      {/* Top Banner & Main Actions */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-700/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
              <FileWarning className="w-3.5 h-3.5" />
              Gestão de Qualidade & Não Conformidades
            </span>
            <span className="text-xs font-mono font-bold text-slate-400">
              Padrão OEG-XXX-26
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight mt-2">
            Controle e Emissão de RNCs
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 font-medium max-w-2xl mt-1 leading-relaxed">
            Emissão de relatórios técnicos de danos, acompanhamento de status de reparos e apuração financeira dos custos do fornecedor versus cliente.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleExportCSV}
            disabled={filteredReports.length === 0}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider transition-all border border-white/10 active:scale-95 disabled:opacity-50 cursor-pointer"
            title="Exportar dados filtrados para planilha CSV"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>

          <button
            onClick={() => {
              setEditingReport(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider transition-all shadow-xl shadow-rose-600/30 active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova RNC
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {/* Total RNCs */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total RNCs</span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
              <FileWarning className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {kpis.total}
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Cadastradas no sistema</p>
        </div>

        {/* Abertas */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-amber-200 dark:border-amber-900/40 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Abertas</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-2">
            {kpis.abertas}
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Aguardando início</p>
        </div>

        {/* Em Andamento */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-purple-200 dark:border-purple-900/40 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">Em Reparo / Análise</span>
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-2">
            {kpis.emAndamento}
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Em tratamento técnico</p>
        </div>

        {/* Encerradas */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900/40 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Encerradas</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-2">
            {kpis.encerradas}
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Concluídas com sucesso</p>
        </div>

        {/* Total Custo Fornecedor */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-rose-200 dark:border-rose-900/40 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">Custo Fornecedor</span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg font-black font-mono text-rose-600 dark:text-rose-400 mt-2 truncate" title={formatBRL(kpis.totalSupplierCost)}>
            {formatBRL(kpis.totalSupplierCost)}
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Fornecedor x Empresa</p>
        </div>

        {/* Saldo / Margem Financeira */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-blue-200 dark:border-blue-900/40 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">Margem Financeira</span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-lg font-black font-mono mt-2 truncate ${kpis.netMargin >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`} title={formatBRL(kpis.netMargin)}>
            {formatBRL(kpis.netMargin)}
          </div>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
            Cobrado: {formatBRL(kpis.totalClientCost)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por número (OEG-XXX-26), cliente, equipamento, TAG ou descrição do dano..."
              className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white text-xs font-bold focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quick Selects */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Status Select */}
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-2xl border border-slate-200 dark:border-slate-700">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
              >
                <option value="all">Todos os Status</option>
                <option value="aberta">Abertas</option>
                <option value="em_analise">Em Análise</option>
                <option value="em_reparo">Em Reparo</option>
                <option value="aguardando_aprovacao">Aguardando Aprovação</option>
                <option value="encerrada">Encerradas</option>
                <option value="cancelada">Canceladas</option>
              </select>
            </div>

            {/* Client Select */}
            {availableClients.length > 0 && (
              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-2xl border border-slate-200 dark:border-slate-700">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={clientFilter}
                  onChange={(e) => setClientFilter(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer max-w-[140px] truncate"
                >
                  <option value="all">Todos os Clientes</option>
                  {availableClients.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Model Select */}
            {availableModels.length > 0 && (
              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-2xl border border-slate-200 dark:border-slate-700">
                <Container className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={modelFilter}
                  onChange={(e) => setModelFilter(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer max-w-[140px] truncate"
                >
                  <option value="all">Todos os Modelos</option>
                  {availableModels.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            )}

            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setViewMode('table')}
                className={`p-2 rounded-xl transition-all cursor-pointer ${viewMode === 'table' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-white'}`}
                title="Visualização em Tabela"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`p-2 rounded-xl transition-all cursor-pointer ${viewMode === 'cards' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-white'}`}
                title="Visualização em Cards"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>

        {/* Active Filters Pill list */}
        {(statusFilter !== 'all' || clientFilter !== 'all' || modelFilter !== 'all' || searchTerm) && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Filtros ativos:</span>
            {statusFilter !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                Status: {RNC_STATUS_MAP[statusFilter]?.label || statusFilter}
                <button onClick={() => setStatusFilter('all')} className="hover:text-rose-500">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {clientFilter !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                Cliente: {clientFilter}
                <button onClick={() => setClientFilter('all')} className="hover:text-rose-500">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {modelFilter !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                Modelo: {modelFilter}
                <button onClick={() => setModelFilter('all')} className="hover:text-rose-500">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {searchTerm && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                Busca: "{searchTerm}"
                <button onClick={() => setSearchTerm('')} className="hover:text-rose-500">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            <button
              onClick={() => {
                setStatusFilter('all');
                setClientFilter('all');
                setModelFilter('all');
                setSearchTerm('');
              }}
              className="text-[11px] font-bold text-rose-500 hover:text-rose-600 underline ml-2 cursor-pointer"
            >
              Limpar todos
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {filteredReports.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-200/80 dark:border-slate-800">
          <div className="w-16 h-16 rounded-3xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center mx-auto mb-4">
            <FileWarning className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Nenhum Relatório de Não Conformidade encontrado
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium max-w-md mx-auto mt-1 mb-6">
            {reports.length === 0 
              ? 'Comece emitindo o primeiro relatório de não conformidade no padrão oficial OEG-001-26.'
              : 'Nenhum relatório corresponde aos filtros ou ao termo de busca pesquisado.'}
          </p>
          <button
            onClick={() => {
              setEditingReport(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-rose-600/20 active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Emitir Nova RNC
          </button>
        </div>
      ) : viewMode === 'table' ? (
        
        /* Table View */
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-4 px-6">Nº Relatório</th>
                  <th className="py-4 px-4">Equipamento & TAG</th>
                  <th className="py-4 px-4">Cliente</th>
                  <th className="py-4 px-4">Status</th>
                  <th className="py-4 px-4">Abertura / Fim</th>
                  <th className="py-4 px-4 text-right">Custo Fornecedor</th>
                  <th className="py-4 px-4 text-right">Custo Cliente</th>
                  <th className="py-4 px-4 text-right">Saldo / Margem</th>
                  <th className="py-4 px-6 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredReports.map((r) => {
                  const statusConf = RNC_STATUS_MAP[r.status] || RNC_STATUS_MAP.aberta;
                  const margin = (r.clientCost || 0) - (r.supplierCost || 0);

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      {/* Nº Relatório */}
                      <td className="py-4 px-6 font-mono font-black text-rose-600 dark:text-rose-400 text-sm whitespace-nowrap">
                        <span className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 px-2.5 py-1 rounded-xl">
                          {r.reportNumber}
                        </span>
                      </td>

                      {/* Equipamento */}
                      <td className="py-4 px-4">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Container className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                          <span className="truncate max-w-[180px]" title={r.equipmentModel}>
                            {r.equipmentModel || 'Equipamento'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono font-bold text-slate-400 mt-0.5">
                          Série: {r.serialNumber || '—'}
                        </div>
                      </td>

                      {/* Cliente */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="font-extrabold text-slate-800 dark:text-slate-200 uppercase bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg text-[11px]">
                          {r.client || '—'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${statusConf.badgeClass}`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                          {statusConf.label}
                        </span>
                      </td>

                      {/* Datas */}
                      <td className="py-4 px-4 whitespace-nowrap text-[11px]">
                        <div className="text-slate-900 dark:text-white font-bold">
                          {formatDate(r.openDate)}
                        </div>
                        <div className="text-slate-400 text-[10px]">
                          {r.closeDate ? `Encerrado: ${formatDate(r.closeDate)}` : 'Em aberto'}
                        </div>
                      </td>

                      {/* Custo Fornecedor */}
                      <td className="py-4 px-4 text-right font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        {formatBRL(r.supplierCost)}
                      </td>

                      {/* Custo Cliente */}
                      <td className="py-4 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {formatBRL(r.clientCost)}
                      </td>

                      {/* Margem */}
                      <td className={`py-4 px-4 text-right font-mono font-black whitespace-nowrap ${margin >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {formatBRL(margin)}
                      </td>

                      {/* Ações */}
                      <td className="py-4 px-6 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Visualizar / Imprimir */}
                          <button
                            onClick={() => {
                              setSelectedReportForPrint(r);
                              setIsPrintModalOpen(true);
                            }}
                            className="p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-all cursor-pointer"
                            title="Visualizar e emitir relatório oficial impresso / PDF"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {/* Quick Encerrar (se não encerrada) */}
                          {r.status !== 'encerrada' && (
                            <button
                              onClick={() => handleQuickClose(r)}
                              disabled={isActionLoading}
                              className="p-2 rounded-xl text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-all cursor-pointer"
                              title="Encerrar RNC rapidamente"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Editar */}
                          <button
                            onClick={() => {
                              setEditingReport(r);
                              setIsModalOpen(true);
                            }}
                            className="p-2 rounded-xl text-slate-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 transition-all cursor-pointer"
                            title="Editar informações do relatório"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          {/* Excluir */}
                          {deleteConfirmId === r.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={async () => {
                                  try {
                                    await onDeleteReport(r.id, r.reportNumber);
                                  } finally {
                                    setDeleteConfirmId(null);
                                  }
                                }}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black uppercase hover:bg-rose-700 transition-all cursor-pointer"
                              >
                                Sim
                              </button>
                              <button
                                onClick={() => setDeleteConfirmId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold hover:bg-slate-300 transition-all cursor-pointer"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                if (canDelete) {
                                  setDeleteConfirmId(r.id);
                                } else if (onRequestDelete) {
                                  onRequestDelete('Relatório de Não Conformidade', r.id, 'rncReports', r.reportNumber);
                                }
                              }}
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-all cursor-pointer"
                              title={canDelete ? 'Excluir relatório' : 'Solicitar exclusão ao moderador'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      ) : (

        /* Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredReports.map((r) => {
            const statusConf = RNC_STATUS_MAP[r.status] || RNC_STATUS_MAP.aberta;
            const margin = (r.clientCost || 0) - (r.supplierCost || 0);

            return (
              <div 
                key={r.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-5 group"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className="font-mono font-black text-rose-600 dark:text-rose-400 text-sm bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 px-3 py-1 rounded-xl">
                      {r.reportNumber}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${statusConf.badgeClass}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                      {statusConf.label}
                    </span>
                  </div>

                  {/* Equipment & Client */}
                  <div className="space-y-1 mb-4">
                    <h4 className="font-black text-slate-900 dark:text-white text-base tracking-tight flex items-center gap-2">
                      <Container className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>{r.equipmentModel}</span>
                    </h4>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-slate-400">Série: {r.serialNumber}</span>
                      <span className="font-black text-slate-700 dark:text-slate-300 uppercase bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md text-[10px]">
                        {r.client}
                      </span>
                    </div>
                  </div>

                  {/* Damage Description Snippet */}
                  <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 mb-4 line-clamp-3 leading-relaxed">
                    <span className="font-bold text-[10px] uppercase text-rose-500 block mb-0.5">Dano:</span>
                    {r.damageDescription}
                  </div>

                  {/* Dates */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] mb-4 text-slate-500 dark:text-slate-400">
                    <div>
                      <span className="text-[9px] font-bold uppercase tracking-wider block text-slate-400">Abertura</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{formatDate(r.openDate)}</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-bold uppercase tracking-wider block text-slate-400">Encerramento</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{formatDate(r.closeDate)}</span>
                    </div>
                  </div>

                  {/* Financials in Card */}
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 text-[11px]">Fornecedor x Empresa:</span>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                        {formatBRL(r.supplierCost)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 text-[11px]">Empresa x Cliente:</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {formatBRL(r.clientCost)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-black">
                      <span className="text-slate-700 dark:text-slate-300">Margem / Saldo:</span>
                      <span className={`font-mono text-sm ${margin >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {formatBRL(margin)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      setSelectedReportForPrint(r);
                      setIsPrintModalOpen(true);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Emitir
                  </button>

                  <button
                    onClick={() => {
                      setEditingReport(r);
                      setIsModalOpen(true);
                    }}
                    className="p-2 rounded-xl text-slate-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 transition-all cursor-pointer"
                    title="Editar"
                  >
                    <Edit className="w-4 h-4" />
                  </button>

                  {r.status !== 'encerrada' && (
                    <button
                      onClick={() => handleQuickClose(r)}
                      disabled={isActionLoading}
                      className="p-2 rounded-xl text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-all cursor-pointer"
                      title="Encerrar RNC"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    onClick={() => {
                      if (canDelete) {
                        onDeleteReport(r.id, r.reportNumber);
                      } else if (onRequestDelete) {
                        onRequestDelete('Relatório de Não Conformidade', r.id, 'rncReports', r.reportNumber);
                      }
                    }}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-all cursor-pointer"
                    title={canDelete ? 'Excluir relatório' : 'Solicitar exclusão'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Creation & Editing Modal */}
      <RNCModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={async (data) => {
          await onSaveReport(data, editingReport?.id);
        }}
        editingReport={editingReport}
        existingReports={reports}
        fleetEquipments={fleetEquipments}
        clients={clients}
        currentUserName={currentUserName}
        currentUserId={currentUserId}
      />

      {/* Printable Report Modal */}
      <RNCPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        report={selectedReportForPrint}
        logoUrl={logoUrl}
      />

    </div>
  );
}
