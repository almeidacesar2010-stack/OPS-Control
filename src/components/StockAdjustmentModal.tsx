import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, RefreshCw, ClipboardCheck, ArrowUpDown, Tag } from 'lucide-react';
import { StockItem } from '../types/stock';

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  stockItems: StockItem[];
  preselectedItem: StockItem | null;
  onConfirmAdjustment: (data: {
    itemId: string;
    newStock: number;
    reason: string;
    notes?: string;
  }) => Promise<void>;
}

const ADJUSTMENT_REASONS = [
  'Inventário Físico / Contagem de Estoque',
  'Avaria / Peça Danificada',
  'Perda / Extravio no Almoxarifado',
  'Validade Vencida / Descarte',
  'Correção de Cadastro / Lançamento Incorreto',
  'Devolução de Material não Utilizado',
  'Outros'
];

export function StockAdjustmentModal({
  isOpen,
  onClose,
  stockItems,
  preselectedItem,
  onConfirmAdjustment
}: StockAdjustmentModalProps) {
  const [selectedItemId, setSelectedItemId] = useState('');
  const [newStock, setNewStock] = useState<number>(0);
  const [reason, setReason] = useState(ADJUSTMENT_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (preselectedItem) {
      setSelectedItemId(preselectedItem.id);
      setNewStock(preselectedItem.currentStock);
    } else if (stockItems.length > 0 && !selectedItemId) {
      setSelectedItemId(stockItems[0].id);
      setNewStock(stockItems[0].currentStock);
    }
  }, [preselectedItem, stockItems, isOpen]);

  if (!isOpen) return null;

  const currentItem = stockItems.find(i => i.id === selectedItemId);
  const previousStock = currentItem?.currentStock ?? 0;
  const difference = newStock - previousStock;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedItemId) {
      setError('Selecione um produto para ajustar.');
      return;
    }

    if (newStock < 0) {
      setError('O saldo físico não pode ser negativo.');
      return;
    }

    if (difference === 0) {
      setError('O novo saldo informado é idêntico ao saldo atual.');
      return;
    }

    if (!reason.trim()) {
      setError('Selecione a justificativa do ajuste.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onConfirmAdjustment({
        itemId: selectedItemId,
        newStock: Number(newStock),
        reason,
        notes: notes.trim()
      });
      onClose();
    } catch (err: any) {
      console.error('Error saving stock adjustment:', err);
      setError(err?.message || 'Falha ao salvar ajuste de estoque.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div 
        className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl border border-blue-500/20">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Ajuste de Saldo / Inventário
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Correção de contagem física com registro no Kardex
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

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl flex items-center gap-2 text-rose-700 dark:text-rose-400 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Item Selector */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-blue-500" />
              Item a Ajustar *
            </label>
            <select
              value={selectedItemId}
              onChange={(e) => {
                setSelectedItemId(e.target.value);
                const found = stockItems.find(i => i.id === e.target.value);
                if (found) setNewStock(found.currentStock);
              }}
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none cursor-pointer"
            >
              {stockItems.map(item => (
                <option key={item.id} value={item.id}>
                  [{item.sku}] {item.name} — Atual: {item.currentStock} {item.unit}
                </option>
              ))}
            </select>
          </div>

          {/* Comparison Cards */}
          <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800/60">
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Saldo Sistema</span>
              <span className="text-base font-black font-mono text-slate-700 dark:text-slate-300">
                {previousStock} {currentItem?.unit}
              </span>
            </div>

            <div className="text-center border-x border-slate-200 dark:border-slate-700 px-2">
              <span className="text-[10px] uppercase font-bold text-blue-500 block mb-1">Novo Saldo Físico</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={newStock}
                onChange={(e) => setNewStock(parseFloat(e.target.value) || 0)}
                required
                className="w-full text-center py-1 px-2 rounded-lg border border-blue-500 bg-white dark:bg-slate-900 font-mono text-base font-black text-blue-600 dark:text-blue-400 outline-none"
              />
            </div>

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Diferença</span>
              <span className={`text-base font-black font-mono ${
                difference > 0 ? 'text-emerald-600' : difference < 0 ? 'text-rose-600' : 'text-slate-400'
              }`}>
                {difference > 0 ? `+${difference}` : difference} {currentItem?.unit}
              </span>
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5 text-purple-500" />
              Motivo do Ajuste *
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none cursor-pointer"
            >
              {ADJUSTMENT_REASONS.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
              Justificativa / Detalhes Adicionais
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Descreva o motivo da divergência física (ex: conferido na contagem mensal do galpão)..."
              className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none resize-none"
            />
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-blue-600/20 transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSubmitting ? 'Ajustando...' : 'Confirmar Ajuste'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
