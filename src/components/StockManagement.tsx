import React, { useState, useMemo } from 'react';
import { 
  Package, 
  Plus, 
  Search, 
  Filter, 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown, 
  Boxes, 
  Download, 
  FileSpreadsheet, 
  ArrowDownLeft, 
  ArrowUpRight, 
  RefreshCw, 
  Eye, 
  Edit, 
  Trash2, 
  PackagePlus, 
  PackageMinus, 
  Calendar, 
  MapPin, 
  Building, 
  ShoppingCart,
  Sparkles,
  Layers,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Undo2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { StockItem, StockMovement, InboundItemDraft, OutboundItemDraft, StockCategory, DEFAULT_STOCK_CATEGORIES } from '../types/stock';
import { StockItemModal } from './StockItemModal';
import { StockInboundModal } from './StockInboundModal';
import { StockOutboundModal } from './StockOutboundModal';
import { StockAdjustmentModal } from './StockAdjustmentModal';
import { StockHistoryModal } from './StockHistoryModal';

interface StockManagementProps {
  stockItems: StockItem[];
  stockMovements: StockMovement[];
  canDelete: boolean;
  isModerator: boolean;
  currentUserId: string;
  currentUserName: string;
  categories?: string[];
  onAddCategory?: (category: string) => Promise<void> | void;
  onDeleteCategory?: (category: string) => Promise<void> | void;
  onSaveItem: (itemData: Omit<StockItem, 'id' | 'createdAt'>, existingId?: string) => Promise<void>;
  onDeleteItem: (itemId: string, itemName: string) => Promise<void>;
  onRequestDelete?: (itemType: string, itemId: string, itemCollection: string, itemName: string) => void;
  onConfirmInbound: (data: {
    documentNumber: string;
    supplier: string;
    date: string;
    notes?: string;
    items: InboundItemDraft[];
  }) => Promise<void>;
  onConfirmOutbound: (data: {
    sector: string;
    recipient: string;
    reason: string;
    documentNumber?: string;
    date: string;
    notes?: string;
    items: OutboundItemDraft[];
  }) => Promise<void>;
  onConfirmAdjustment: (data: {
    itemId: string;
    newStock: number;
    reason: string;
    notes?: string;
  }) => Promise<void>;
  onReversalMovement: (movement: StockMovement, reason: string) => Promise<void>;
  onSeedDemoStock?: () => Promise<void>;
}

export function StockManagement({
  stockItems,
  stockMovements,
  canDelete,
  isModerator,
  currentUserId,
  currentUserName,
  categories = DEFAULT_STOCK_CATEGORIES,
  onAddCategory,
  onDeleteCategory,
  onSaveItem,
  onDeleteItem,
  onRequestDelete,
  onConfirmInbound,
  onConfirmOutbound,
  onConfirmAdjustment,
  onReversalMovement,
  onSeedDemoStock
}: StockManagementProps) {
  const currentCategories = (categories && categories.length > 0) ? categories : DEFAULT_STOCK_CATEGORIES;
  const [activeTab, setActiveTab] = useState<'catalog' | 'movements' | 'replenishment'>('catalog');
  
  // Modals state
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
  
  const [isInboundModalOpen, setIsInboundModalOpen] = useState(false);
  const [isOutboundModalOpen, setIsOutboundModalOpen] = useState(false);
  
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [adjustmentPreselectedItem, setAdjustmentPreselectedItem] = useState<StockItem | null>(null);
  
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyItem, setHistoryItem] = useState<StockItem | null>(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CRITICAL' | 'NORMAL' | 'ZERO' | 'INACTIVE'>('ALL');
  
  // Movements filter
  const [movementTypeFilter, setMovementTypeFilter] = useState<string>('ALL');
  const [movementSearch, setMovementSearch] = useState('');

  // Reversal dialog state
  const [reversalTarget, setReversalTarget] = useState<StockMovement | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [isReversing, setIsReversing] = useState(false);

  // Pagination for catalog
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // KPIs
  const totalItemsCount = stockItems.length;
  const activeItemsCount = stockItems.filter(i => i.status !== 'inactive').length;
  
  const totalPhysicalUnits = useMemo(() => {
    return stockItems.reduce((acc, curr) => acc + (curr.currentStock || 0), 0);
  }, [stockItems]);

  const criticalItems = useMemo(() => {
    return stockItems.filter(i => i.status !== 'inactive' && i.currentStock <= i.minStock);
  }, [stockItems]);

  const currentMonthEntries = useMemo(() => {
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return stockMovements.filter(m => m.type === 'ENTRADA' && !m.isReversed && (m.date || '').startsWith(currentMonthStr));
  }, [stockMovements]);

  const currentMonthExits = useMemo(() => {
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return stockMovements.filter(m => m.type === 'SAIDA' && !m.isReversed && (m.date || '').startsWith(currentMonthStr));
  }, [stockMovements]);

  const totalEntriesUnitsMonth = currentMonthEntries.reduce((acc, curr) => acc + (curr.quantity || 0), 0);
  const totalExitsUnitsMonth = currentMonthExits.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

  // Filtered Catalog Items
  const filteredItems = useMemo(() => {
    return stockItems.filter(item => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      
      if (statusFilter === 'CRITICAL' && item.currentStock > item.minStock) return false;
      if (statusFilter === 'ZERO' && item.currentStock > 0) return false;
      if (statusFilter === 'NORMAL' && (item.currentStock <= item.minStock || item.status === 'inactive')) return false;
      if (statusFilter === 'INACTIVE' && item.status !== 'inactive') return false;

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchSku = item.sku.toLowerCase().includes(term);
        const matchName = item.name.toLowerCase().includes(term);
        const matchComm = (item.commercialName || '').toLowerCase().includes(term);
        const matchLoc = (item.location || '').toLowerCase().includes(term);
        const matchSup = (item.supplier || '').toLowerCase().includes(term);
        return matchSku || matchName || matchComm || matchLoc || matchSup;
      }
      return true;
    });
  }, [stockItems, categoryFilter, statusFilter, searchTerm]);

  // Paginated items
  const totalPages = Math.ceil(filteredItems.length / itemsPerPage) || 1;
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  // Filtered Movements
  const filteredMovements = useMemo(() => {
    return stockMovements.filter(m => {
      if (movementTypeFilter !== 'ALL' && m.type !== movementTypeFilter) return false;
      if (movementSearch.trim()) {
        const term = movementSearch.toLowerCase();
        const matchSku = m.itemSku.toLowerCase().includes(term);
        const matchName = m.itemName.toLowerCase().includes(term);
        const matchDoc = (m.documentNumber || '').toLowerCase().includes(term);
        const matchParty = (m.supplier || m.recipient || m.sector || '').toLowerCase().includes(term);
        const matchReason = (m.reason || '').toLowerCase().includes(term);
        return matchSku || matchName || matchDoc || matchParty || matchReason;
      }
      return true;
    }).sort((a, b) => new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime());
  }, [stockMovements, movementTypeFilter, movementSearch]);

  // Export Catalog to XLSX
  const exportCatalogToExcel = () => {
    const data = filteredItems.map(item => ({
      'Código SKU': item.sku,
      'Produto': item.name,
      'Nome Comercial': item.commercialName || item.name,
      'Categoria': item.category,
      'Unidade': item.unit,
      'Saldo Atual': item.currentStock,
      'Estoque Mínimo': item.minStock,
      'Localização': item.location || '—',
      'Fornecedor': item.supplier || '—',
      'Status': item.status === 'active' ? 'Ativo' : 'Inativo'
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Estoque OEG');
    XLSX.writeFile(workbook, `Catalogo_Estoque_OEG_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Export Movements to XLSX
  const exportMovementsToExcel = () => {
    const data = filteredMovements.map(m => ({
      'Data': m.date || '—',
      'Tipo': m.type,
      'Código SKU': m.itemSku,
      'Produto': m.itemName,
      'Quantidade': m.quantity,
      'Unidade': m.unit,
      'Saldo Anterior': m.previousStock,
      'Novo Saldo': m.newStock,
      'Documento / NF': m.documentNumber || '—',
      'Fornecedor / Setor / Solicitante': m.supplier || m.recipient || m.sector || '—',
      'Motivo': m.reason,
      'Lote': m.batchNumber || '—',
      'Validade': m.expirationDate || '—',
      'Usuário': m.userName,
      'Estornado': m.isReversed ? 'SIM' : 'NÃO'
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Kardex Movimentacoes');
    XLSX.writeFile(workbook, `Kardex_Movimentacoes_OEG_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Export Replenishment / Purchase List to XLSX
  const exportReplenishmentToExcel = () => {
    const data = criticalItems.map(item => {
      const suggestedQty = Math.max(1, (item.minStock * 2) - item.currentStock);

      return {
        'Código SKU': item.sku,
        'Produto': item.name,
        'Categoria': item.category,
        'Saldo Atual': item.currentStock,
        'Estoque Mínimo': item.minStock,
        'Unidade': item.unit,
        'Sugestão de Compra': suggestedQty,
        'Fornecedor': item.supplier || '—',
        'Localização': item.location || '—'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Lista de Reposicao');
    XLSX.writeFile(workbook, `Lista_Compras_Reposicao_OEG_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleOpenEdit = (item: StockItem) => {
    setEditingItem(item);
    setIsItemModalOpen(true);
  };

  const handleOpenHistory = (item: StockItem) => {
    setHistoryItem(item);
    setIsHistoryModalOpen(true);
  };

  const handleOpenAdjustment = (item: StockItem) => {
    setAdjustmentPreselectedItem(item);
    setIsAdjustmentModalOpen(true);
  };

  const handleExecuteReversal = async () => {
    if (!reversalTarget || !reversalReason.trim()) return;
    try {
      setIsReversing(true);
      await onReversalMovement(reversalTarget, reversalReason.trim());
      setReversalTarget(null);
      setReversalReason('');
    } catch (err: any) {
      console.error('Reversal error:', err);
      alert(err?.message || 'Falha ao estornar movimentação.');
    } finally {
      setIsReversing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Top Header Card */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-[32px] p-6 border border-slate-200/60 dark:border-slate-800/60 shadow-xl shadow-slate-900/5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 rounded-2xl shadow-lg shadow-amber-500/20">
              <Boxes className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  PCP & Almoxarifado Central
                </span>
                <span className="text-xs text-slate-400">
                  • {totalItemsCount} produtos cadastrados
                </span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1">
                Controle de Estoque & Materiais
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Entradas por documento, requisição por setor, controle físico e rastreabilidade Kardex
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                setEditingItem(null);
                setIsItemModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black text-xs uppercase tracking-wider hover:bg-slate-800 dark:hover:bg-slate-100 transition-all shadow-md active:scale-95"
            >
              <Plus className="w-4 h-4 text-amber-500" />
              Novo Item
            </button>

            <button
              onClick={() => setIsInboundModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
            >
              <PackagePlus className="w-4 h-4" />
              Entrada por NF
            </button>

            <button
              onClick={() => setIsOutboundModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-600/20 transition-all active:scale-95"
            >
              <PackageMinus className="w-4 h-4" />
              Saída de Material
            </button>

            <button
              onClick={() => {
                setAdjustmentPreselectedItem(null);
                setIsAdjustmentModalOpen(true);
              }}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-wider transition-all"
              title="Ajuste Rápido de Inventário"
            >
              <RefreshCw className="w-4 h-4 text-blue-500" />
              Ajuste
            </button>

            {stockItems.length === 0 && onSeedDemoStock && (
              <button
                onClick={onSeedDemoStock}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-bold text-xs transition-colors hover:bg-amber-200"
                title="Carregar itens padrão de demonstração"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Carregar Amostras
              </button>
            )}
          </div>
        </div>

        {/* Module Sub-tabs */}
        <div className="flex items-center gap-2 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={() => setActiveTab('catalog')}
            className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all ${
              activeTab === 'catalog'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Boxes className="w-4 h-4" />
            Catálogo & Saldos ({filteredItems.length})
          </button>

          <button
            onClick={() => setActiveTab('movements')}
            className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all ${
              activeTab === 'movements'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            Kardex & Movimentações ({stockMovements.length})
          </button>

          <button
            onClick={() => setActiveTab('replenishment')}
            className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all relative ${
              activeTab === 'replenishment'
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            Reposição & Alertas
            {criticalItems.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse">
                {criticalItems.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Volume */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-3xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-lg shadow-slate-900/5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Volume Físico Estocado
            </span>
            <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
              {totalPhysicalUnits.toLocaleString('pt-BR')} <span className="text-sm font-normal text-slate-400">un.</span>
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Soma de todas as unidades físicas em estoque
          </div>
        </div>

        {/* Card 2: Total Items */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-3xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-lg shadow-slate-900/5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Itens no Catálogo
            </span>
            <div className="p-2.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-xl">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
              {activeItemsCount}
            </span>
            <span className="text-xs text-slate-400 font-bold">
              ativos / {totalItemsCount} total
            </span>
          </div>
          <div className="mt-2 text-[11px] text-emerald-600 font-semibold">
            {currentCategories.length} categorias estruturadas
          </div>
        </div>

        {/* Card 3: Critical Alert */}
        <div 
          onClick={() => {
            setActiveTab('catalog');
            setStatusFilter('CRITICAL');
          }}
          className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-3xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-lg shadow-slate-900/5 cursor-pointer hover:border-rose-400 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-rose-500">
              Abaixo do Mínimo / Crítico
            </span>
            <div className="p-2.5 bg-rose-500/10 text-rose-600 rounded-xl group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-rose-600">
              {criticalItems.length}
            </span>
            <span className="text-xs text-slate-400 font-bold">
              itens necessitam ressuprimento
            </span>
          </div>
          <div className="mt-2 text-[11px] text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
            <span>Clique para filtrar materiais críticos</span>
          </div>
        </div>

        {/* Card 4: Month Flow */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-3xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-lg shadow-slate-900/5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Fluxo no Mês Atual
            </span>
            <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 text-emerald-600 font-black">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Entradas: {currentMonthEntries.length}</span>
            </div>
            <div className="flex items-center gap-1.5 text-amber-600 font-black">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Saídas: {currentMonthExits.length}</span>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-400 flex justify-between font-mono">
            <span>+{totalEntriesUnitsMonth} un. recebidas</span>
            <span>-{totalExitsUnitsMonth} un. expedidas</span>
          </div>
        </div>
      </div>

      {/* TAB 1: CATALOG & BALANCES */}
      {activeTab === 'catalog' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-[28px] p-4 border border-slate-200/60 dark:border-slate-800/60 shadow-lg shadow-slate-900/5 flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Search */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Buscar SKU, nome, localização..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            {/* Category & Status Filter */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
              >
                <option value="ALL">Todas as Categorias</option>
                {currentCategories.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
              >
                <option value="ALL">Todos os Níveis de Estoque</option>
                <option value="CRITICAL">Apenas Crítico / Abaixo do Mínimo</option>
                <option value="NORMAL">Estoque Normal / Seguro</option>
                <option value="ZERO">Itens Zerados (Saldo 0)</option>
                <option value="INACTIVE">Inativos / Descontinuados</option>
              </select>

              {/* Export Button */}
              <button
                onClick={exportCatalogToExcel}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors ml-auto md:ml-0"
                title="Exportar Catálogo para Excel"
              >
                <Download className="w-3.5 h-3.5" />
                Excel
              </button>
            </div>
          </div>

          {/* Catalog Table */}
          <div className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden">
            {paginatedItems.length === 0 ? (
              <div className="p-16 text-center">
                <Boxes className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3 animate-bounce" />
                <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">
                  Nenhum material encontrado com os filtros aplicados
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Ajuste a busca ou cadastre novos produtos no catálogo de materiais.
                </p>
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setCategoryFilter('ALL');
                    setStatusFilter('ALL');
                  }}
                  className="mt-4 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
                >
                  Limpar Filtros
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-4 px-4">Código / SKU</th>
                      <th className="py-4 px-4">Produto & Descrição</th>
                      <th className="py-4 px-4">Categoria</th>
                      <th className="py-4 px-4">Localização</th>
                      <th className="py-4 px-4 text-center">Saldo Atual</th>
                      <th className="py-4 px-4 text-center">Estoque Mínimo</th>
                      <th className="py-4 px-4 text-center">Status</th>
                      <th className="py-4 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedItems.map((item) => {
                      const isCritical = item.currentStock <= item.minStock;
                      const isZero = item.currentStock === 0;

                      return (
                        <tr 
                          key={item.id} 
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors group"
                        >
                          {/* SKU */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-mono font-black text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                              {item.sku}
                            </span>
                          </td>

                          {/* Product & Name */}
                          <td className="py-3.5 px-4 min-w-[200px]">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {item.name}
                            </div>
                            {item.commercialName && item.commercialName !== item.name && (
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {item.commercialName}
                              </div>
                            )}
                          </td>

                          {/* Category */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-[11px]">
                              {item.category}
                            </span>
                          </td>

                          {/* Location */}
                          <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-400">
                            {item.location ? (
                              <div className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-amber-500" />
                                <span>{item.location}</span>
                              </div>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>

                          {/* Current Stock */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span className={`font-mono text-sm font-black ${
                              isZero ? 'text-slate-400' :
                              isCritical ? 'text-rose-600 dark:text-rose-400' :
                              'text-emerald-600 dark:text-emerald-400'
                            }`}>
                              {item.currentStock} {item.unit}
                            </span>
                          </td>

                          {/* Min Stock */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap font-mono text-slate-500">
                            {item.minStock} {item.unit}
                          </td>

                          {/* Status Badge */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            {item.status === 'inactive' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500">
                                Inativo
                              </span>
                            ) : isZero ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-300">
                                Zerado
                              </span>
                            ) : isCritical ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800 flex items-center justify-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Crítico
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                Normal
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Kardex View */}
                              <button
                                onClick={() => handleOpenHistory(item)}
                                className="p-1.5 text-blue-600 hover:text-blue-800 dark:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                                title="Ver Kardex do Item"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              {/* Quick Adjustment */}
                              <button
                                onClick={() => handleOpenAdjustment(item)}
                                className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                title="Ajuste Físico"
                              >
                                <RefreshCw className="w-4 h-4" />
                              </button>

                              {/* Edit */}
                              <button
                                onClick={() => handleOpenEdit(item)}
                                className="p-1.5 text-amber-600 hover:text-amber-800 dark:text-amber-400 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                                title="Editar Cadastro"
                              >
                                <Edit className="w-4 h-4" />
                              </button>

                              {/* Delete */}
                              {canDelete || isModerator || (item as any).createdByUid === currentUserId || (item as any).createdBy === currentUserName ? (
                                <button
                                  onClick={() => onDeleteItem(item.id, item.name)}
                                  className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                  title="Excluir Item"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              ) : onRequestDelete && (
                                <button
                                  onClick={() => onRequestDelete('Item de Estoque', item.id, 'stockItems', `[${item.sku}] ${item.name}`)}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
                                  title="Solicitar Exclusão"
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
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Mostrando página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> ({filteredItems.length} itens)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: KARDEX & ALL MOVEMENTS */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-[28px] p-4 border border-slate-200/60 dark:border-slate-800/60 shadow-lg shadow-slate-900/5 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={movementSearch}
                onChange={(e) => setMovementSearch(e.target.value)}
                placeholder="Buscar por NF, SKU, produto, setor..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <select
                value={movementTypeFilter}
                onChange={(e) => setMovementTypeFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
              >
                <option value="ALL">Todos os Tipos de Movimento</option>
                <option value="ENTRADA">Apenas Entradas (Recebimento)</option>
                <option value="SAIDA">Apenas Saídas (Requisição)</option>
                <option value="AJUSTE">Apenas Ajustes de Inventário</option>
                <option value="ESTORNO">Apenas Estornos / Reversões</option>
              </select>

              <button
                onClick={exportMovementsToExcel}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors ml-auto md:ml-0"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar Kardex (Excel)
              </button>
            </div>
          </div>

          {/* Movements Table */}
          <div className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden">
            {filteredMovements.length === 0 ? (
              <div className="p-16 text-center text-slate-400 text-xs">
                Nenhuma movimentação encontrada com os filtros selecionados.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-4 px-4">Data</th>
                      <th className="py-4 px-4">Tipo</th>
                      <th className="py-4 px-4">SKU / Produto</th>
                      <th className="py-4 px-4 text-center">Quantidade</th>
                      <th className="py-4 px-4 text-center">Saldo</th>
                      <th className="py-4 px-4">Documento / NF</th>
                      <th className="py-4 px-4">Origem / Destino</th>
                      <th className="py-4 px-4">Motivo / Finalidade</th>
                      <th className="py-4 px-4">Operador</th>
                      <th className="py-4 px-4 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredMovements.map((mov) => {
                      const isEntrada = mov.type === 'ENTRADA';
                      const isSaida = mov.type === 'SAIDA';
                      const isAjuste = mov.type === 'AJUSTE';
                      const isEstorno = mov.type === 'ESTORNO';

                      return (
                        <tr 
                          key={mov.id} 
                          className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors ${
                            mov.isReversed ? 'opacity-40 bg-slate-50/40 dark:bg-slate-800/20' : ''
                          }`}
                        >
                          <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-400">
                            {mov.date || '—'}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide ${
                              isEntrada ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' :
                              isSaida ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400' :
                              isAjuste ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400' :
                              'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-400'
                            }`}>
                              {isEntrada && <ArrowDownLeft className="w-3 h-3" />}
                              {isSaida && <ArrowUpRight className="w-3 h-3" />}
                              {isAjuste && <RefreshCw className="w-3 h-3" />}
                              {isEstorno && <Undo2 className="w-3 h-3" />}
                              {mov.type}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-slate-500 mr-1.5">[{mov.itemSku}]</span>
                            <span className="font-bold text-slate-900 dark:text-white">{mov.itemName}</span>
                          </td>

                          <td className="py-3 px-4 text-center font-mono font-black whitespace-nowrap">
                            <span className={isEntrada ? 'text-emerald-600' : isSaida ? 'text-amber-600' : 'text-slate-700 dark:text-slate-300'}>
                              {isEntrada ? `+${mov.quantity}` : isSaida ? `-${mov.quantity}` : mov.quantity} {mov.unit}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-center font-mono text-[11px] whitespace-nowrap">
                            <span className="text-slate-400">{mov.previousStock}</span>
                            <span className="mx-1 text-slate-300">→</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">{mov.newStock}</span>
                          </td>

                          <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {mov.documentNumber || '—'}
                          </td>

                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {mov.supplier || mov.recipient || mov.sector || '—'}
                          </td>

                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-xs truncate" title={mov.reason}>
                            {mov.reason}
                          </td>

                          <td className="py-3 px-4 text-slate-500 text-[11px] whitespace-nowrap">
                            {mov.userName}
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {!mov.isReversed && mov.type !== 'ESTORNO' && isModerator && (
                              <button
                                onClick={() => {
                                  setReversalTarget(mov);
                                  setReversalReason('');
                                }}
                                className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-700 text-slate-600 dark:text-slate-300 transition-colors"
                              >
                                Estornar
                              </button>
                            )}
                            {mov.isReversed && (
                              <span className="text-[10px] text-slate-400 italic">Estornado</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: REPLENISHMENT & PURCHASE SUGGESTIONS */}
      {activeTab === 'replenishment' && (
        <div className="space-y-4">
          <div className="bg-rose-50/60 dark:bg-rose-950/30 rounded-[28px] p-6 border border-rose-200 dark:border-rose-800/60 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-black text-sm">
                <AlertTriangle className="w-5 h-5" />
                <span>Painel de Reposição & Alertas de Estoque Crítico</span>
              </div>
              <p className="text-xs text-rose-600/80 dark:text-rose-400/80 mt-1">
                Itens com saldo igual ou abaixo do estoque de segurança estipulado. Gere a lista de pedidos com 1 clique.
              </p>
            </div>

            <button
              onClick={exportReplenishmentToExcel}
              disabled={criticalItems.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-rose-600/20 transition-all disabled:opacity-40"
            >
              <ShoppingCart className="w-4 h-4" />
              Exportar Lista de Compras (Excel)
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden">
            {criticalItems.length === 0 ? (
              <div className="p-16 text-center text-slate-400 text-xs">
                Excelente! Nenhum material está abaixo do nível mínimo no momento.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-4 px-4">SKU</th>
                      <th className="py-4 px-4">Produto</th>
                      <th className="py-4 px-4 text-center">Saldo Atual</th>
                      <th className="py-4 px-4 text-center">Estoque Mínimo</th>
                      <th className="py-4 px-4 text-center">Sugestão de Compra</th>
                      <th className="py-4 px-4">Fornecedor Habitual</th>
                      <th className="py-4 px-4 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {criticalItems.map((item) => {
                      const suggestedQty = Math.max(1, (item.minStock * 2) - item.currentStock);

                      return (
                        <tr key={item.id} className="hover:bg-rose-50/20 dark:hover:bg-rose-950/20 transition-colors">
                          <td className="py-3 px-4 font-mono font-black text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {item.sku}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                            {item.name}
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-black text-rose-600">
                            {item.currentStock} {item.unit}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-slate-500">
                            {item.minStock} {item.unit}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <span className="px-3 py-1 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-mono font-black">
                              +{suggestedQty} {item.unit}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {item.supplier || '—'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              onClick={() => {
                                setIsInboundModalOpen(true);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 transition-colors"
                            >
                              Registrar Entrada
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-modals */}
      <StockItemModal
        isOpen={isItemModalOpen}
        onClose={() => {
          setIsItemModalOpen(false);
          setEditingItem(null);
        }}
        onSave={onSaveItem}
        itemToEdit={editingItem}
        existingSkus={stockItems.map(i => i.sku)}
        categories={currentCategories}
        onAddCategory={onAddCategory}
        onDeleteCategory={onDeleteCategory}
      />

      <StockInboundModal
        isOpen={isInboundModalOpen}
        onClose={() => setIsInboundModalOpen(false)}
        stockItems={stockItems}
        onConfirmInbound={onConfirmInbound}
      />

      <StockOutboundModal
        isOpen={isOutboundModalOpen}
        onClose={() => setIsOutboundModalOpen(false)}
        stockItems={stockItems}
        onConfirmOutbound={onConfirmOutbound}
      />

      <StockAdjustmentModal
        isOpen={isAdjustmentModalOpen}
        onClose={() => {
          setIsAdjustmentModalOpen(false);
          setAdjustmentPreselectedItem(null);
        }}
        stockItems={stockItems}
        preselectedItem={adjustmentPreselectedItem}
        onConfirmAdjustment={onConfirmAdjustment}
      />

      <StockHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => {
          setIsHistoryModalOpen(false);
          setHistoryItem(null);
        }}
        item={historyItem}
        movements={stockMovements}
        onReversal={(m) => {
          setReversalTarget(m);
          setReversalReason('');
        }}
        canReversal={isModerator}
      />

      {/* Reversal Confirmation Modal */}
      {reversalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Confirmar Estorno de Movimentação
              </h3>
            </div>
            
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Você está prestes a estornar a movimentação de <strong>{reversalTarget.type}</strong> de <strong>{reversalTarget.quantity} {reversalTarget.unit}</strong> do item <strong>[{reversalTarget.itemSku}] {reversalTarget.itemName}</strong>.
              O saldo do item no estoque será recomposto automaticamente.
            </p>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Motivo / Justificativa do Estorno *
              </label>
              <textarea
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                placeholder="Ex: Lançamento em duplicidade / Cancelamento da requisição..."
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReversalTarget(null)}
                className="px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleExecuteReversal}
                disabled={!reversalReason.trim() || isReversing}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-rose-600/20 disabled:opacity-40"
              >
                {isReversing ? 'Estornando...' : 'Confirmar Estorno'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
