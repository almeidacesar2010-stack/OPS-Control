import React, { useState } from 'react';
import { X, Plus, Trash2, Save, User, Building, Calendar, AlertCircle, PackageMinus, ClipboardList, ShieldAlert } from 'lucide-react';
import { StockItem, OutboundItemDraft } from '../types/stock';

interface StockOutboundModalProps {
  isOpen: boolean;
  onClose: () => void;
  stockItems: StockItem[];
  onConfirmOutbound: (data: {
    sector: string;
    recipient: string;
    reason: string;
    documentNumber?: string;
    date: string;
    notes?: string;
    items: OutboundItemDraft[];
  }) => Promise<void>;
}

const SECTORS = [
  'Oficina / Manutenção Mecânica',
  'Descontaminação & Lavagem',
  'Operações Offshore / PCP',
  'Pintura & Jateamento',
  'Inspeção de Qualidade / END',
  'Almoxarifado & Logística',
  'Administrativo / Geral'
];

export function StockOutboundModal({
  isOpen,
  onClose,
  stockItems,
  onConfirmOutbound
}: StockOutboundModalProps) {
  const activeItems = stockItems.filter(i => i.status !== 'inactive');

  const [sector, setSector] = useState(SECTORS[0]);
  const [recipient, setRecipient] = useState('');
  const [reason, setReason] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

  const [items, setItems] = useState<OutboundItemDraft[]>([
    {
      itemId: '',
      sku: '',
      name: '',
      unit: 'UN',
      currentStock: 0,
      quantity: 1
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
        unit: target.unit,
        currentStock: target.currentStock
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

  const handleAddItemRow = () => {
    setItems(prev => [
      ...prev,
      {
        itemId: '',
        sku: '',
        name: '',
        unit: 'UN',
        currentStock: 0,
        quantity: 1
      }
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  // Check if any item exceeds available stock
  const hasInsufficientStock = items.some(it => it.itemId && it.quantity > it.currentStock);

  const totalOutboundQuantity = items.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!recipient.trim()) {
      setError('Informe o nome do solicitante / colaborador que está retirando o material.');
      return;
    }

    if (!reason.trim()) {
      setError('Informe o motivo ou destinação do material (ex: O.S., Tanque, Manutenção).');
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
        setError(`A quantidade do item "${it.name}" deve ser maior que zero.`);
        return;
      }
      if (it.quantity > it.currentStock) {
        setError(`Saldo insuficiente para o item "${it.name}". Saldo disponível: ${it.currentStock} ${it.unit}, solicitado: ${it.quantity} ${it.unit}.`);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      await onConfirmOutbound({
        sector,
        recipient: recipient.trim(),
        reason: reason.trim(),
        documentNumber: documentNumber.trim() || undefined,
        date,
        notes: notes.trim(),
        items
      });
      onClose();
    } catch (err: any) {
      console.error('Error confirming outbound:', err);
      setError(err?.message || 'Falha ao registrar saída de estoque.');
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
        <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/20">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-2xl border border-amber-500/20">
              <PackageMinus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Saída / Requisição de Materiais
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Baixa de estoque com validação estrita de saldo e rastreabilidade por setor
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

          {/* Outbound Attribution Header */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800/60">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-blue-500" />
                Setor Solicitante *
              </label>
              <select
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none cursor-pointer focus:ring-2 focus:ring-amber-500/20"
              >
                {SECTORS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-amber-500" />
                Solicitante / Colaborador *
              </label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Ex: Carlos Silva / Mat. 1420"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                Data da Saída *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          {/* Row 2: Motivo / Aplicação & Documento */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <ClipboardList className="w-3.5 h-3.5 text-indigo-500" />
                Finalidade / Aplicação / Destino *
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex: Manutenção Preventiva Tanque 5000L (O.S. #1024) ou Consumo Geral"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Nº Requisição / OS (Opcional)
              </label>
              <input
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="Ex: REQ-084 / OS-1024"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          {/* Items Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Itens a Retirar ({items.length})
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  O sistema valida o saldo em estoque em tempo real
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 text-xs font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar Outro Item
              </button>
            </div>

            <div className="space-y-3">
              {items.map((row, idx) => {
                const isOverStock = row.itemId && row.quantity > row.currentStock;
                const isZeroStock = row.itemId && row.currentStock <= 0;

                return (
                  <div 
                    key={idx} 
                    className={`p-4 rounded-2xl bg-white dark:bg-slate-800/80 border transition-all ${
                      isOverStock 
                        ? 'border-rose-400 dark:border-rose-700 bg-rose-50/30 dark:bg-rose-950/20' 
                        : 'border-slate-200 dark:border-slate-700/80 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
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
                      {/* Product select */}
                      <div className="md:col-span-8">
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">
                          Produto / Material *
                        </label>
                        <select
                          value={row.itemId}
                          onChange={(e) => handleItemSelect(idx, e.target.value)}
                          required
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white outline-none cursor-pointer"
                        >
                          <option value="">Selecione o produto...</option>
                          {activeItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              [{item.sku}] {item.name} — Saldo: {item.currentStock} {item.unit}
                            </option>
                          ))}
                        </select>
                        {row.itemId && (
                          <div className="text-[10px] mt-1 flex items-center justify-between">
                            <span className={isZeroStock ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                              Saldo Atual em Estoque: <strong className="font-mono">{row.currentStock} {row.unit}</strong>
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Quantity */}
                      <div className="md:col-span-4">
                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">
                          Qtd. Solicitada *
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={row.quantity || ''}
                            onChange={(e) => handleQuantityChange(idx, parseFloat(e.target.value) || 0)}
                            required
                            className={`w-full px-3 py-2 rounded-xl border font-mono text-xs font-black outline-none ${
                              isOverStock 
                                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-600 focus:ring-2 focus:ring-rose-500' 
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400'
                            }`}
                          />
                          <span className="absolute right-2 top-2 text-[10px] font-bold text-slate-400">
                            {row.unit || 'UN'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {isOverStock && (
                      <div className="mt-2 p-2 bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 rounded-xl flex items-center gap-2 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                        <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
                        <span>Atenção: A quantidade solicitada ({row.quantity}) excede o saldo físico disponível ({row.currentStock} {row.unit}). A saída não pode ser efetuada com saldo negativo.</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
              Observações Adicionais
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Peça retirada para substituição imediata no campo..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none"
            />
          </div>

          {/* Summary Banner */}
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500 text-slate-950 rounded-xl font-black text-xs">
                TOTAL
              </div>
              <div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {items.length} item(ns) na requisição • {totalOutboundQuantity} unidades totais
                </p>
                <p className="text-[10px] text-slate-400">
                  Destino: {sector} ({recipient || 'Não informado'})
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total de Peças</span>
              <span className="text-xl font-black font-mono text-amber-600 dark:text-amber-400">
                {totalOutboundQuantity} un.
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
            disabled={isSubmitting || hasInsufficientStock}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-600/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" />
            {isSubmitting ? 'Registrando Saída...' : 'Confirmar Saída de Material'}
          </button>
        </div>
      </div>
    </div>
  );
}
