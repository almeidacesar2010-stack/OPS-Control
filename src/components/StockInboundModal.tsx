import React, { useState } from 'react';
import { X, Plus, Trash2, Save, FileText, Building2, Calendar, AlertCircle, PackagePlus } from 'lucide-react';
import { StockItem, InboundItemDraft } from '../types/stock';

interface StockInboundModalProps {
  isOpen: boolean;
  onClose: () => void;
  stockItems: StockItem[];
  onConfirmInbound: (data: {
    documentNumber: string;
    supplier: string;
    date: string;
    notes?: string;
    items: InboundItemDraft[];
  }) => Promise<void>;
}

export function StockInboundModal({
  isOpen,
  onClose,
  stockItems,
  onConfirmInbound
}: StockInboundModalProps) {
  const activeItems = stockItems.filter(i => i.status !== 'inactive');

  const [documentNumber, setDocumentNumber] = useState('');
  const [supplier, setSupplier] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  
  const [items, setItems] = useState<InboundItemDraft[]>([
    {
      itemId: '',
      sku: '',
      name: '',
      unit: 'UN',
      quantity: 1,
      batchNumber: '',
      expirationDate: ''
    }
  ]);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleItemSelect = (index: number, selectedId: string) => {
    const target = activeItems.find(i => i.id === selectedId);
    if (!target) return;

    setItems(prev => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        itemId: target.id,
        sku: target.sku,
        name: target.name,
        unit: target.unit
      };
      return next;
    });
  };

  const handleQuantityChange = (index: number, qty: number) => {
    const validQty = Math.max(0, qty);
    setItems(prev => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        quantity: validQty
      };
      return next;
    });
  };

  const handleFieldChange = (index: number, field: 'batchNumber' | 'expirationDate', value: string) => {
    setItems(prev => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        [field]: value
      };
      return next;
    });
  };

  const handleAddItemRow = () => {
    setItems(prev => [
      ...prev,
      {
        itemId: '',
        sku: '',
        name: '',
        unit: 'UN',
        quantity: 1,
        batchNumber: '',
        expirationDate: ''
      }
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  const totalInvoiceQuantity = items.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!documentNumber.trim()) {
      setError('Informe o número da Nota Fiscal (NF) ou documento de entrada.');
      return;
    }

    if (!supplier.trim()) {
      setError('Informe o fornecedor ou emitente da Nota Fiscal.');
      return;
    }

    // Validate items
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.itemId) {
        setError(`Selecione o produto na linha ${i + 1}.`);
        return;
      }
      if (it.quantity <= 0) {
        setError(`A quantidade do item "${it.name || 'linha ' + (i + 1)}" deve ser maior que zero.`);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      await onConfirmInbound({
        documentNumber: documentNumber.trim(),
        supplier: supplier.trim(),
        date,
        notes: notes.trim(),
        items
      });
      onClose();
    } catch (err: any) {
      console.error('Error confirming inbound:', err);
      setError(err?.message || 'Falha ao registrar entrada por NF.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div 
        className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/20">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl border border-emerald-500/20">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Entrada de Materiais por Nota Fiscal
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Recebimento físico de materiais, registro de lote e estocagem
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-2xl flex items-center gap-3 text-rose-700 dark:text-rose-400 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Invoice Header Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800/60">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-500" />
                Número da Nota Fiscal (NF) *
              </label>
              <input
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="Ex: NF-e 004128"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-amber-500" />
                Fornecedor / Emitente *
              </label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Ex: Válvulas do Brasil Ltda"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                Data de Recebimento *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          {/* Items Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Itens da Nota Fiscal ({items.length})
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Adicione os produtos recebidos na fatura
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 text-xs font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar Outro Item
              </button>
            </div>

            <div className="space-y-3">
              {items.map((row, idx) => {
                const selectedStock = stockItems.find(s => s.id === row.itemId);
                return (
                  <div 
                    key={idx} 
                    className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-3 relative group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                        Item #{idx + 1}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(idx)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      {/* Select Product */}
                      <div className="md:col-span-8">
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">
                          Produto / Material do Catálogo *
                        </label>
                        <select
                          value={row.itemId}
                          onChange={(e) => handleItemSelect(idx, e.target.value)}
                          required
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white outline-none cursor-pointer"
                        >
                          <option value="">Selecione um produto...</option>
                          {activeItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              [{item.sku}] {item.name} (Atual: {item.currentStock} {item.unit})
                            </option>
                          ))}
                        </select>
                        {selectedStock && (
                          <div className="text-[10px] text-slate-400 mt-1 flex gap-2">
                            <span>Saldo atual: <strong className="text-slate-700 dark:text-slate-300">{selectedStock.currentStock} {selectedStock.unit}</strong></span>
                            {selectedStock.location && (
                              <span>• Local: <strong className="text-slate-700 dark:text-slate-300">{selectedStock.location}</strong></span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Quantity */}
                      <div className="md:col-span-4">
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">
                          Qtd. Entrada *
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={row.quantity || ''}
                            onChange={(e) => handleQuantityChange(idx, parseFloat(e.target.value) || 0)}
                            required
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-black text-emerald-600 dark:text-emerald-400 outline-none"
                          />
                          <span className="absolute right-2 top-2 text-[10px] font-bold text-slate-400">
                            {row.unit || 'UN'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Batch & Expiration (optional line) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-1">
                          Lote do Fabricante (Opcional)
                        </label>
                        <input
                          type="text"
                          value={row.batchNumber || ''}
                          onChange={(e) => handleFieldChange(idx, 'batchNumber', e.target.value)}
                          placeholder="Ex: LT-2026-X8"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-700 dark:text-slate-300 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-1">
                          Validade do Lote (Opcional)
                        </label>
                        <input
                          type="date"
                          value={row.expirationDate || ''}
                          onChange={(e) => handleFieldChange(idx, 'expirationDate', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
              Observações Adicionais da Entrada
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Entregue pela transportadora X, material conferido sem avarias..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none"
            />
          </div>

          {/* Summary Banner */}
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500 text-slate-950 rounded-xl font-black text-xs">
                TOTAL
              </div>
              <div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {items.length} item(ns) na fatura • {totalInvoiceQuantity} unidades totais
                </p>
                <p className="text-[10px] text-slate-400">
                  Os saldos físicos de estoque serão atualizados imediatamente.
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total de Peças</span>
              <span className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {totalInvoiceQuantity} un.
              </span>
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSubmitting ? 'Confirmando Entrada...' : 'Confirmar Entrada no Estoque'}
          </button>
        </div>
      </div>
    </div>
  );
}
