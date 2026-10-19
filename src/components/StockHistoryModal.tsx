import React from 'react';
import { X, ArrowDownLeft, ArrowUpRight, RefreshCw, Undo2, Calendar, FileText, User, Printer, Package } from 'lucide-react';
import { StockItem, StockMovement } from '../types/stock';

interface StockHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: StockItem | null;
  movements: StockMovement[];
  onReversal?: (movement: StockMovement) => void;
  canReversal?: boolean;
}

export function StockHistoryModal({
  isOpen,
  onClose,
  item,
  movements,
  onReversal,
  canReversal
}: StockHistoryModalProps) {
  if (!isOpen || !item) return null;

  const itemMovements = movements
    .filter(m => m.itemId === item.id)
    .sort((a, b) => new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime());

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in print:p-0 print:bg-white">
      <div 
        className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden print:border-none print:shadow-none print:max-w-none print:max-h-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 print:bg-white print:border-b-2">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl border border-blue-500/20">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-800 font-mono text-xs font-black text-slate-800 dark:text-slate-200">
                  {item.sku}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
                  {item.category}
                </span>
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                {item.name}
              </h3>
              {item.commercialName && item.commercialName !== item.name && (
                <p className="text-xs text-slate-500">
                  Nome Comercial: {item.commercialName}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              onClick={handlePrint}
              className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Imprimir Ficha de Kardex"
            >
              <Printer className="w-5 h-5" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick Item Summary Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/60 dark:border-slate-800/60 text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Saldo Físico Atual</span>
            <span className="text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
              {item.currentStock} {item.unit}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Estoque Mínimo</span>
            <span className="text-base font-black font-mono text-rose-500">
              {item.minStock} {item.unit}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Localização Física</span>
            <span className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate block" title={item.location || 'Não definida'}>
              {item.location || 'Não definida'}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Fornecedor Habitual</span>
            <span className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate block" title={item.supplier || 'Não definido'}>
              {item.supplier || 'Não definido'}
            </span>
          </div>
        </div>

        {/* Movements Ledger Table */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Histórico de Movimentações ({itemMovements.length})
            </h4>
            <span className="text-[11px] text-slate-400">
              Ordem cronológica inversa (mais recentes primeiro)
            </span>
          </div>

          {itemMovements.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              Nenhuma movimentação registrada para este item até o momento.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-3">Data</th>
                    <th className="p-3">Tipo</th>
                    <th className="p-3">Qtd.</th>
                    <th className="p-3">Saldo</th>
                    <th className="p-3">Documento</th>
                    <th className="p-3">Origem / Destino</th>
                    <th className="p-3">Motivo / Aplicação</th>
                    <th className="p-3">Usuário</th>
                    {canReversal && <th className="p-3 text-right">Ação</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {itemMovements.map((mov) => {
                    const isEntrada = mov.type === 'ENTRADA';
                    const isSaida = mov.type === 'SAIDA';
                    const isAjuste = mov.type === 'AJUSTE';
                    const isEstorno = mov.type === 'ESTORNO';

                    return (
                      <tr 
                        key={mov.id} 
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                          mov.isReversed ? 'opacity-50 line-through' : ''
                        }`}
                      >
                        <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {mov.date || '—'}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide ${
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
                        <td className="p-3 font-mono font-black whitespace-nowrap">
                          <span className={
                            isEntrada ? 'text-emerald-600' :
                            isSaida ? 'text-amber-600' :
                            'text-slate-700 dark:text-slate-300'
                          }>
                            {isEntrada ? `+${mov.quantity}` : isSaida ? `-${mov.quantity}` : mov.quantity} {mov.unit}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[11px] whitespace-nowrap">
                          <span className="text-slate-400">{mov.previousStock}</span>
                          <span className="mx-1 text-slate-300">→</span>
                          <span className="font-bold text-slate-900 dark:text-white">{mov.newStock}</span>
                        </td>
                        <td className="p-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {mov.documentNumber || '—'}
                        </td>
                        <td className="p-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {mov.supplier || mov.recipient || mov.sector || '—'}
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-400 max-w-xs truncate" title={mov.reason}>
                          {mov.reason}
                        </td>
                        <td className="p-3 text-slate-500 text-[11px] whitespace-nowrap">
                          {mov.userName || 'Sistema'}
                        </td>
                        {canReversal && (
                          <td className="p-3 text-right whitespace-nowrap">
                            {!mov.isReversed && mov.type !== 'ESTORNO' && onReversal && (
                              <button
                                onClick={() => onReversal(mov)}
                                className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-rose-100 hover:text-rose-700 text-slate-600 transition-colors"
                                title="Estornar esta movimentação"
                              >
                                Estornar
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between print:hidden">
          <span className="text-xs text-slate-400">
            Kardex eletrônico auditável com rastreabilidade total
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
