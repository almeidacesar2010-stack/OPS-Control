import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, Package, Hash, Tag, Layers, MapPin, Building, Plus, Minus, Check } from 'lucide-react';
import { StockItem, StockCategory, StockUnit, DEFAULT_STOCK_CATEGORIES } from '../types/stock';

interface StockItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (itemData: Omit<StockItem, 'id' | 'createdAt'>, existingId?: string) => Promise<void>;
  itemToEdit: StockItem | null;
  existingSkus: string[];
  categories?: string[];
  onAddCategory?: (category: string) => Promise<void> | void;
  onDeleteCategory?: (category: string) => Promise<void> | void;
}

const UNITS: { value: StockUnit; label: string }[] = [
  { value: 'UN', label: 'Unidade (UN)' },
  { value: 'KG', label: 'Quilograma (KG)' },
  { value: 'L', label: 'Litro (L)' },
  { value: 'M', label: 'Metro (M)' },
  { value: 'CX', label: 'Caixa (CX)' },
  { value: 'PAR', label: 'Par (PAR)' },
  { value: 'JOGO', label: 'Jogo / Kit (JOGO)' },
  { value: 'ROLO', label: 'Rolo (ROLO)' },
  { value: 'PCT', label: 'Pacote (PCT)' },
  { value: 'LT', label: 'Lata (LT)' },
  { value: 'TB', label: 'Tubo / Barra (TB)' },
];

export function StockItemModal({
  isOpen,
  onClose,
  onSave,
  itemToEdit,
  existingSkus,
  categories = DEFAULT_STOCK_CATEGORIES,
  onAddCategory,
  onDeleteCategory
}: StockItemModalProps) {
  const currentCategories = (categories && categories.length > 0) ? categories : DEFAULT_STOCK_CATEGORIES;
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [commercialName, setCommercialName] = useState('');
  const [category, setCategory] = useState<StockCategory>(currentCategories[0] || 'Peças & Válvulas');
  const [unit, setUnit] = useState<StockUnit>('UN');
  const [description, setDescription] = useState('');
  const [currentStock, setCurrentStock] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(5);
  const [location, setLocation] = useState('');
  const [supplier, setSupplier] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [notes, setNotes] = useState('');
  
  // Category inline add/delete states
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (itemToEdit) {
      setSku(itemToEdit.sku || '');
      setName(itemToEdit.name || '');
      setCommercialName(itemToEdit.commercialName || '');
      setCategory((itemToEdit.category as StockCategory) || currentCategories[0] || 'Peças & Válvulas');
      setUnit((itemToEdit.unit as StockUnit) || 'UN');
      setDescription(itemToEdit.description || '');
      setCurrentStock(itemToEdit.currentStock ?? 0);
      setMinStock(itemToEdit.minStock ?? 5);
      setLocation(itemToEdit.location || '');
      setSupplier(itemToEdit.supplier || '');
      setStatus(itemToEdit.status || 'active');
      setNotes(itemToEdit.notes || '');
    } else {
      // Auto-suggest next SKU prefix based on category
      const prefix = 'MAT-';
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      setSku(`${prefix}${randomNum}`);
      setName('');
      setCommercialName('');
      setCategory(currentCategories[0] || 'Peças & Válvulas');
      setUnit('UN');
      setDescription('');
      setCurrentStock(0);
      setMinStock(5);
      setLocation('');
      setSupplier('');
      setStatus('active');
      setNotes('');
    }
    setError(null);
    setIsAddingCategory(false);
    setNewCategoryName('');
    setCategoryToDelete(null);
  }, [itemToEdit, isOpen]);

  const handleConfirmAddCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setError('Informe o nome da nova categoria.');
      return;
    }
    if (currentCategories.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      setError(`A categoria "${trimmed}" já existe.`);
      return;
    }
    try {
      if (onAddCategory) {
        await onAddCategory(trimmed);
      }
      setCategory(trimmed);
      setIsAddingCategory(false);
      setNewCategoryName('');
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Erro ao adicionar categoria.');
    }
  };

  const handleDeleteCategoryClick = (cat: string) => {
    if (currentCategories.length <= 1) {
      setError('Deve haver pelo menos uma categoria no sistema.');
      return;
    }
    setCategoryToDelete(cat);
  };

  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    try {
      const catBeingDeleted = categoryToDelete;
      if (onDeleteCategory) {
        await onDeleteCategory(catBeingDeleted);
      }
      const remaining = currentCategories.filter(c => c !== catBeingDeleted);
      if (remaining.length > 0) {
        setCategory(remaining[0]);
      }
      setCategoryToDelete(null);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Erro ao remover categoria.');
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanSku = sku.trim().toUpperCase();
    const cleanName = name.trim();

    if (!cleanSku) {
      setError('O código SKU é obrigatório.');
      return;
    }

    if (!cleanName) {
      setError('O nome do material/produto é obrigatório.');
      return;
    }

    // Check SKU collision if new item or SKU changed
    const isNew = !itemToEdit;
    const skuChanged = itemToEdit && itemToEdit.sku.toUpperCase() !== cleanSku;
    if ((isNew || skuChanged) && existingSkus.map(s => s.toUpperCase()).includes(cleanSku)) {
      setError(`O código SKU "${cleanSku}" já está cadastrado para outro produto.`);
      return;
    }

    if (minStock < 0) {
      setError('O estoque mínimo não pode ser negativo.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onSave({
        sku: cleanSku,
        name: cleanName,
        commercialName: commercialName.trim() || cleanName,
        category,
        unit,
        description: description.trim(),
        currentStock: Number(currentStock) || 0,
        minStock: Number(minStock) || 0,
        location: location.trim(),
        supplier: supplier.trim(),
        status,
        notes: notes.trim(),
        updatedAt: new Date().toISOString()
      }, itemToEdit?.id);

      onClose();
    } catch (err: any) {
      console.error('Error saving stock item:', err);
      setError(err?.message || 'Erro ao salvar item de estoque.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div 
        className="bg-white dark:bg-slate-900 rounded-[28px] border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-2xl border border-amber-500/20">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                {itemToEdit ? 'Editar Item do Estoque' : 'Cadastrar Novo Item no Estoque'}
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Almoxarifado & Controle de Materiais OEG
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

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-2xl flex items-center gap-3 text-rose-700 dark:text-rose-400 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Row 1: SKU & Name */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-amber-500" />
                Código SKU *
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                placeholder="Ex: VALV-INOX-01"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-blue-500" />
                Nome do Item / Material *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Válvula de Esfera 3 Pol. Flangeada Inox"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>
          </div>

          {/* Row 2: Commercial Name & Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Nome Comercial / Apelido
              </label>
              <input
                type="text"
                value={commercialName}
                onChange={(e) => setCommercialName(e.target.value)}
                placeholder="Ex: Válvula 3'' Tanque 5000L"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-purple-500" />
                  Categoria *
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCategory(prev => !prev);
                      setCategoryToDelete(null);
                    }}
                    className="p-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:hover:bg-purple-900/50 dark:text-purple-300 transition-colors border border-purple-200/60 dark:border-purple-800/60"
                    title="Cadastrar Nova Categoria (+)"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategoryClick(category)}
                    disabled={currentCategories.length <= 1}
                    className="p-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:hover:bg-rose-900/50 dark:text-rose-300 transition-colors border border-rose-200/60 dark:border-rose-800/60 disabled:opacity-40 disabled:cursor-not-allowed"
                    title={`Apagar Categoria Selecionada [${category}] (-)`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Modo de adição de nova categoria */}
              {isAddingCategory ? (
                <div className="flex items-center gap-2 p-1.5 bg-purple-50/80 dark:bg-purple-950/40 rounded-xl border border-purple-300 dark:border-purple-700/60 animate-fade-in">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nome da nova categoria..."
                    className="flex-1 px-3 py-1.5 text-xs font-bold bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 outline-none text-slate-900 dark:text-white"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmAddCategory();
                      } else if (e.key === 'Escape') {
                        setIsAddingCategory(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleConfirmAddCategory}
                    className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCategory(false);
                      setNewCategoryName('');
                    }}
                    className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as StockCategory)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none cursor-pointer"
                >
                  {currentCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}

              {/* Confirmação de exclusão da categoria selecionada */}
              {categoryToDelete && (
                <div className="mt-2 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center justify-between gap-2 text-xs animate-fade-in">
                  <span className="text-rose-700 dark:text-rose-300 font-medium truncate">
                    Apagar categoria <strong>"{categoryToDelete}"</strong>?
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleConfirmDeleteCategory}
                      className="px-2 py-1 bg-rose-600 text-white text-[11px] font-bold rounded-lg hover:bg-rose-700 transition-colors"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryToDelete(null)}
                      className="px-2 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-bold rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Row 3: Stock Levels & Units */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/60 dark:border-slate-800/60">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Unidade *
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as StockUnit)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white outline-none cursor-pointer"
              >
                {UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
                Saldo Atual {itemToEdit && '(Bloqueado)'}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={!!itemToEdit}
                value={currentStock}
                onChange={(e) => setCurrentStock(parseFloat(e.target.value) || 0)}
                className={`w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-xs font-black outline-none ${
                  itemToEdit 
                    ? 'bg-slate-100 dark:bg-slate-900/60 text-slate-500 cursor-not-allowed' 
                    : 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400'
                }`}
              />
              {itemToEdit && (
                <span className="text-[9px] text-slate-400 mt-0.5 block">Use 'Ajuste' ou 'Entrada'</span>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-1">
                Estoque Mínimo (Alerta) *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={minStock}
                onChange={(e) => setMinStock(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs font-black text-rose-600 dark:text-rose-400 outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
          </div>

          {/* Row 4: Location & Supplier */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                Localização Física
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex: Prateleira B3 / Box 2"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/20 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-amber-500" />
                Fornecedor Habitual
              </label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Ex: Fornecedor Industrial Ltda"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500/20 outline-none"
              />
            </div>
          </div>

          {/* Description & Status */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-3">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Especificação Técnica / Observações
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Detalhes técnicos, dimensões, roscas, material (AISI 316, Teflon, etc.)..."
                className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Status do Item
              </label>
              <div className="flex flex-col gap-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300">
                  <input
                    type="radio"
                    name="item_status"
                    checked={status === 'active'}
                    onChange={() => setStatus('active')}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Ativo</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300">
                  <input
                    type="radio"
                    name="item_status"
                    checked={status === 'inactive'}
                    onChange={() => setStatus('inactive')}
                    className="text-rose-600 focus:ring-rose-500"
                  />
                  <span>Inativo / Descontinuado</span>
                </label>
              </div>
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
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSubmitting ? 'Salvando...' : itemToEdit ? 'Atualizar Item' : 'Cadastrar Item'}
          </button>
        </div>
      </div>
    </div>
  );
}
