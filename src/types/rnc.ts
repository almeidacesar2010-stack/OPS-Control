export type RNCStatus = 
  | 'aberta' 
  | 'em_analise' 
  | 'em_reparo' 
  | 'aguardando_aprovacao' 
  | 'encerrada' 
  | 'cancelada';

export interface RNCStatusConfig {
  label: string;
  badgeClass: string;
  bgLight: string;
  borderClass: string;
  textClass: string;
}

export const RNC_STATUS_MAP: Record<RNCStatus, RNCStatusConfig> = {
  aberta: {
    label: 'Aberta',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300 dark:border-amber-700',
    bgLight: 'bg-amber-50 dark:bg-amber-950/20',
    borderClass: 'border-amber-300 dark:border-amber-800',
    textClass: 'text-amber-600 dark:text-amber-400'
  },
  em_analise: {
    label: 'Em Análise',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300 dark:border-blue-700',
    bgLight: 'bg-blue-50 dark:bg-blue-950/20',
    borderClass: 'border-blue-300 dark:border-blue-800',
    textClass: 'text-blue-600 dark:text-blue-400'
  },
  em_reparo: {
    label: 'Em Reparo',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border-purple-300 dark:border-purple-700',
    bgLight: 'bg-purple-50 dark:bg-purple-950/20',
    borderClass: 'border-purple-300 dark:border-purple-800',
    textClass: 'text-purple-600 dark:text-purple-400'
  },
  aguardando_aprovacao: {
    label: 'Aguardando Aprovação',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300 border-orange-300 dark:border-orange-700',
    bgLight: 'bg-orange-50 dark:bg-orange-950/20',
    borderClass: 'border-orange-300 dark:border-orange-800',
    textClass: 'text-orange-600 dark:text-orange-400'
  },
  encerrada: {
    label: 'Encerrada',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
    bgLight: 'bg-emerald-50 dark:bg-emerald-950/20',
    borderClass: 'border-emerald-300 dark:border-emerald-800',
    textClass: 'text-emerald-600 dark:text-emerald-400'
  },
  cancelada: {
    label: 'Cancelada',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400 border-slate-300 dark:border-slate-700',
    bgLight: 'bg-slate-50 dark:bg-slate-900/40',
    borderClass: 'border-slate-300 dark:border-slate-700',
    textClass: 'text-slate-500 dark:text-slate-400'
  }
};

export interface NonConformanceReport {
  id: string;
  reportNumber: string; // Formato obrigatório: OEG-[número]-26 (ex: OEG-001-26)
  damageDescription: string;
  equipmentModel: string;
  serialNumber: string;
  client: string;
  status: RNCStatus;
  openDate: string; // YYYY-MM-DD
  closeDate?: string | null; // YYYY-MM-DD
  supplierCost: number; // Custo Fornecedor x Empresa (R$)
  clientCost: number; // Custo Empresa x Cliente (R$)
  rootCause?: string;
  correctiveAction?: string;
  responsible?: string;
  notes?: string;
  userId?: string;
  userName?: string;
  createdAt?: any;
  updatedAt?: any;
}

export function formatRNCNumber(input: string | number): string {
  if (typeof input === 'number') {
    return `OEG-${input.toString().padStart(3, '0')}-26`;
  }
  const clean = input.trim();
  // Se já estiver no formato OEG-xxx-26, mantém
  const match = clean.match(/^OEG-(\d+)-26$/i);
  if (match) {
    const num = match[1];
    return `OEG-${num.padStart(3, '0')}-26`;
  }
  // Se o usuário digitou só o número (ex: "1" ou "001")
  const numOnlyMatch = clean.match(/^(\d+)$/);
  if (numOnlyMatch) {
    return `OEG-${numOnlyMatch[1].padStart(3, '0')}-26`;
  }
  // Se tem hífen no meio (ex: OEG-5 ou 5-26)
  const partial = clean.replace(/[^0-9]/g, '');
  if (partial) {
    return `OEG-${partial.padStart(3, '0')}-26`;
  }
  return clean || 'OEG-001-26';
}

export function extractRNCSequence(reportNumber: string): number {
  const match = reportNumber.match(/OEG-(\d+)-26/i) || reportNumber.match(/(\d+)/);
  if (match) {
    return parseInt(match[1], 10);
  }
  return 0;
}

export function getNextRNCNumber(existing: NonConformanceReport[]): string {
  let maxSeq = 0;
  existing.forEach(r => {
    const seq = extractRNCSequence(r.reportNumber);
    if (seq > maxSeq) {
      maxSeq = seq;
    }
  });
  const nextSeq = maxSeq + 1;
  return `OEG-${nextSeq.toString().padStart(3, '0')}-26`;
}
