import React, { useState, useEffect } from 'react';
import { 
  X, 
  Save, 
  AlertTriangle, 
  DollarSign, 
  Calendar, 
  Building2, 
  Container, 
  Hash, 
  FileText,
  CheckCircle2,
  HelpCircle,
  Clock,
  Sparkles
} from 'lucide-react';
import { NonConformanceReport, RNCStatus, RNC_STATUS_MAP, formatRNCNumber, getNextRNCNumber } from '../types/rnc';
import { FleetEquipment } from '../types/fleet';
import { Client } from '../types';

interface RNCModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (report: Partial<NonConformanceReport>) => Promise<void>;
  editingReport?: NonConformanceReport | null;
  existingReports: NonConformanceReport[];
  fleetEquipments?: FleetEquipment[];
  clients?: Client[];
  currentUserName?: string;
  currentUserId?: string;
}

const COMMON_MODELS = [
  'Tanque de 1.325L',
  'Tanque de 1.500L',
  'Tanque de 2.000L',
  'Tanque de 2.500L',
  'Tanque de 3.000L',
  'Tanque de 4.000L',
  'Tanque de 5.000L',
  'Tanque de 5.200L',
  'CCU Mini Container',
  'CCU Cesta 12m',
  'CCU Half Height',
  'CCU Caixa de Ferramentas',
  'Outro Equipamento'
];

const DEFAULT_CLIENTS = [
  'DORF',
  'CHAMPIONX',
  'SLB',
  'HALLIBURTON',
  'HELIX',
  'PRIO',
  'BRAVA ENERGY',
  'BAKER HUGHES',
  'EQUINOR',
  'PETROBRAS'
];

export function RNCModal({
  isOpen,
  onClose,
  onSave,
  editingReport,
  existingReports,
  fleetEquipments = [],
  clients = [],
  currentUserName,
  currentUserId
}: RNCModalProps) {
  if (!isOpen) return null;

  const [reportNumber, setReportNumber] = useState('');
  const [damageDescription, setDamageDescription] = useState('');
  const [equipmentModel, setEquipmentModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [client, setClient] = useState('');
  const [status, setStatus] = useState<RNCStatus>('aberta');
  const [openDate, setOpenDate] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [supplierCost, setSupplierCost] = useState<number | string>(0);
  const [clientCost, setClientCost] = useState<number | string>(0);
  const [rootCause, setRootCause] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize or reset form
  useEffect(() => {
    if (editingReport) {
      setReportNumber(editingReport.reportNumber || '');
      setDamageDescription(editingReport.damageDescription || '');
      setEquipmentModel(editingReport.equipmentModel || '');
      setSerialNumber(editingReport.serialNumber || '');
      setClient(editingReport.client || '');
      setStatus(editingReport.status || 'aberta');
      setOpenDate(editingReport.openDate || new Date().toISOString().split('T')[0]);
      setCloseDate(editingReport.closeDate || '');
      setSupplierCost(editingReport.supplierCost ?? 0);
      setClientCost(editingReport.clientCost ?? 0);
      setRootCause(editingReport.rootCause || '');
      setCorrectiveAction(editingReport.correctiveAction || '');
      setNotes(editingReport.notes || '');
    } else {
      // Auto generate next sequence number in format OEG-[num]-26
      const nextNum = getNextRNCNumber(existingReports);
      setReportNumber(nextNum);
      setDamageDescription('');
      setEquipmentModel('');
      setSerialNumber('');
      setClient('');
      setStatus('aberta');
      setOpenDate(new Date().toISOString().split('T')[0]);
      setCloseDate('');
      setSupplierCost(0);
      setClientCost(0);
      setRootCause('');
      setCorrectiveAction('');
      setNotes('');
    }
    setErrorMessage(null);
  }, [editingReport, existingReports, isOpen]);

  // When status changes to 'encerrada', suggest closeDate if empty
  const handleStatusChange = (newStatus: RNCStatus) => {
    setStatus(newStatus);
    if (newStatus === 'encerrada' && !closeDate) {
      setCloseDate(new Date().toISOString().split('T')[0]);
    } else if (newStatus !== 'encerrada' && !editingReport?.closeDate) {
      // If user moved away from encerrada and didn't have an existing closeDate
      // optional: leave it or keep as is
    }
  };

  // If serialNumber changes and matches a fleet equipment, auto-fill model and client if empty
  const handleSerialNumberChange = (val: string) => {
    const uppercaseVal = val.toUpperCase();
    setSerialNumber(uppercaseVal);
    const matched = fleetEquipments.find(e => e.equipmentNumber?.toUpperCase() === uppercaseVal);
    if (matched) {
      if (!equipmentModel && matched.type) {
        setEquipmentModel(matched.type);
      }
      if (!client && matched.clientId) {
        setClient(matched.clientId);
      }
    }
  };

  const numSupplierCost = typeof supplierCost === 'number' ? supplierCost : parseFloat(supplierCost) || 0;
  const numClientCost = typeof clientCost === 'number' ? clientCost : parseFloat(clientCost) || 0;
  const margin = numClientCost - numSupplierCost;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validation
    const formattedNum = formatRNCNumber(reportNumber);
    if (!formattedNum) {
      setErrorMessage('Informe o número do relatório no formato OEG-[número]-26.');
      return;
    }

    if (!damageDescription.trim()) {
      setErrorMessage('A descrição do dano encontrado é obrigatória.');
      return;
    }

    if (!equipmentModel.trim()) {
      setErrorMessage('Informe o modelo do equipamento.');
      return;
    }

    if (!serialNumber.trim()) {
      setErrorMessage('Informe o número de série do equipamento.');
      return;
    }

    if (!client.trim()) {
      setErrorMessage('Informe o cliente responsável.');
      return;
    }

    if (!openDate) {
      setErrorMessage('A data de abertura é obrigatória.');
      return;
    }

    if (status === 'encerrada' && !closeDate) {
      setErrorMessage('Para encerrar a RNC, informe a data de encerramento.');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload: Partial<NonConformanceReport> = {
        reportNumber: formattedNum,
        damageDescription: damageDescription.trim(),
        equipmentModel: equipmentModel.trim(),
        serialNumber: serialNumber.trim().toUpperCase(),
        client: client.trim(),
        status,
        openDate,
        closeDate: closeDate ? closeDate : null,
        supplierCost: numSupplierCost,
        clientCost: numClientCost,
        rootCause: rootCause.trim() || undefined,
        correctiveAction: correctiveAction.trim() || undefined,
        notes: notes.trim() || undefined,
        userId: editingReport?.userId || currentUserId,
        userName: editingReport?.userName || currentUserName
      };

      await onSave(payload);
      onClose();
    } catch (err: any) {
      console.error('Error saving RNC:', err);
      setErrorMessage(err?.message || 'Erro ao salvar o Relatório de Não Conformidade.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Client list options merged with existing db clients
  const allClients = Array.from(
    new Set([
      ...DEFAULT_CLIENTS,
      ...clients.map(c => c.razaoSocial).filter(Boolean),
      ...fleetEquipments.map(f => f.clientId).filter(Boolean) as string[]
    ])
  ).sort();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-slate-950/80 backdrop-blur-sm">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-inner">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                {editingReport ? 'Editar Relatório de Não Conformidade' : 'Novo Relatório de Não Conformidade'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Padrão oficial de numeração: <span className="font-mono font-bold text-rose-600">OEG-[número]-26</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6 max-h-[80vh] overflow-y-auto">
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-3">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Section 1: Número da RNC, Status e Datas */}
          <div className="p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Hash className="w-4 h-4 text-blue-500" />
              Identificação & Ciclo de Vida
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Número do Relatório */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Número do Relatório *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={reportNumber}
                    onChange={(e) => setReportNumber(e.target.value)}
                    onBlur={() => setReportNumber(formatRNCNumber(reportNumber))}
                    placeholder="OEG-001-26"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black text-sm text-rose-600 dark:text-rose-400 tracking-wide focus:ring-2 focus:ring-rose-500 focus:outline-none"
                    required
                  />
                  <span className="absolute right-3 top-2.5 text-[10px] font-bold text-slate-400 uppercase">
                    OEG-XXX-26
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Ex: OEG-001-26 (gerado sequencialmente)
                </p>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Status da RNC *
                </label>
                <select
                  value={status}
                  onChange={(e) => handleStatusChange(e.target.value as RNCStatus)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer"
                >
                  <option value="aberta">Aberta</option>
                  <option value="em_analise">Em Análise</option>
                  <option value="em_reparo">Em Reparo</option>
                  <option value="aguardando_aprovacao">Aguardando Aprovação</option>
                  <option value="encerrada">Encerrada</option>
                  <option value="cancelada">Cancelada</option>
                </select>
              </div>

              {/* Data de Abertura */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Data de Abertura *
                </label>
                <input
                  type="date"
                  value={openDate}
                  onChange={(e) => setOpenDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Data de Encerramento (opcional ou obrigatória se status = encerrada) */}
            <div className="pt-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                <span>Data de Encerramento {status === 'encerrada' && <span className="text-rose-500">*</span>}</span>
                {status !== 'encerrada' && (
                  <span className="text-[10px] text-slate-400 font-normal">Preencher ao finalizar o caso</span>
                )}
              </label>
              <input
                type="date"
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
                className="w-full sm:w-1/2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Section 2: Equipamento e Cliente */}
          <div className="p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Container className="w-4 h-4 text-purple-500" />
              Equipamento & Cliente
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Modelo do Equipamento */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Modelo do Equipamento *
                </label>
                <input
                  type="text"
                  list="equipment-models-list"
                  value={equipmentModel}
                  onChange={(e) => setEquipmentModel(e.target.value)}
                  placeholder="Ex: Tanque de 1500L"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  required
                />
                <datalist id="equipment-models-list">
                  {COMMON_MODELS.map(m => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              {/* Número de Série / TAG */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Número de Série / TAG *
                </label>
                <input
                  type="text"
                  list="fleet-tags-list"
                  value={serialNumber}
                  onChange={(e) => handleSerialNumberChange(e.target.value)}
                  placeholder="Ex: TQ-1049"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold text-sm uppercase focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  required
                />
                <datalist id="fleet-tags-list">
                  {fleetEquipments.map(f => (
                    <option key={f.id} value={f.equipmentNumber}>
                      {f.equipmentNumber} {f.clientId ? `(${f.clientId})` : ''}
                    </option>
                  ))}
                </datalist>
              </div>

              {/* Cliente */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Cliente *
                </label>
                <input
                  type="text"
                  list="clients-list"
                  value={client}
                  onChange={(e) => setClient(e.target.value.toUpperCase())}
                  placeholder="Ex: DORF, SLB, CHAMPIONX..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm uppercase focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  required
                />
                <datalist id="clients-list">
                  {allClients.map(c => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Section 3: Descrição do Dano Encontrado */}
          <div className="p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Descrição do Dano Encontrado *
            </h4>

            <div>
              <textarea
                value={damageDescription}
                onChange={(e) => setDamageDescription(e.target.value)}
                rows={4}
                placeholder="Descreva em detalhes a não conformidade ou o dano identificado no equipamento (ex: Amassado na lateral superior direita, solda rompida no olhal de içamento, válvula danificada com vazamento)..."
                className="w-full p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none leading-relaxed"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  Causa Raiz / Análise Técnica (Opcional)
                </label>
                <textarea
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  rows={2}
                  placeholder="Causa provável (ex: Impacto durante transporte marítimo, fadiga de material)..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  Ação Corretiva / Reparo Proposto (Opcional)
                </label>
                <textarea
                  value={correctiveAction}
                  onChange={(e) => setCorrectiveAction(e.target.value)}
                  rows={2}
                  placeholder="Ação corretiva (ex: Substituição de válvula, desamassamento e ensaio de LP)..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Custos Financeiros (Fornecedor x Empresa e Empresa x Cliente) */}
          <div className="p-5 bg-gradient-to-br from-slate-50 to-blue-50/30 dark:from-slate-800/40 dark:to-blue-950/20 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                Custos Financeiros do Relatório
              </span>
              <span className="text-[10px] text-slate-400 font-bold uppercase">
                Valores em R$ (BRL)
              </span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Custo Fornecedor x Empresa */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Custo Fornecedor x Empresa (R$)
                </label>
                <p className="text-[10px] text-slate-400 mb-2">
                  Valor pago aos fornecedores e prestadores pela OEG
                </p>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 font-bold text-slate-400 text-sm">
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={supplierCost}
                    onChange={(e) => setSupplierCost(e.target.value)}
                    placeholder="0,00"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-base text-rose-600 dark:text-rose-400 focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Custo Empresa x Cliente */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Custo Empresa x Cliente (R$)
                </label>
                <p className="text-[10px] text-slate-400 mb-2">
                  Valor cobrado / repassado ao cliente responsável
                </p>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 font-bold text-slate-400 text-sm">
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={clientCost}
                    onChange={(e) => setClientCost(e.target.value)}
                    placeholder="0,00"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-base text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Resultado Financeiro / Margem Card */}
            <div className={`p-4 rounded-xl border flex items-center justify-between ${margin >= 0 ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800' : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'}`}>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Balanço Financeiro da RNC (Cliente - Fornecedor)
                </span>
                <span className={`text-lg font-black font-mono ${margin >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(margin)}
                </span>
              </div>
              <div className="text-right">
                <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${margin >= 0 ? 'bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200' : 'bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-200'}`}>
                  {margin >= 0 ? 'Resultado Positivo' : 'Déficit'}
                </span>
              </div>
            </div>
          </div>

          {/* Section 5: Observações Adicionais */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Observações Gerais (Opcional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Informações adicionais para controle interno..."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-wider hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-blue-500/20 active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {isSubmitting ? 'Salvando...' : editingReport ? 'Atualizar RNC' : 'Salvar RNC'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
