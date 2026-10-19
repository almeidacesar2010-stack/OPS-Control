import { Timestamp } from 'firebase/firestore';

export type StockUnit = 'UN' | 'KG' | 'L' | 'M' | 'CX' | 'PAR' | 'ROLO' | 'JOGO' | 'PCT' | 'LT' | 'TB';

export type StockCategory = string;

export const DEFAULT_STOCK_CATEGORIES: string[] = [
  'Peças & Válvulas',
  'Produtos Químicos & Descontaminação',
  'EPIs & Segurança',
  'Mangueiras & Conexões',
  'Consumíveis & Solda',
  'Ferramentas',
  'Tintas & Revestimentos',
  'Juntas & Vedações',
  'Fixadores & Parafusos',
  'Outros'
];

export interface StockItem {
  id: string;
  sku: string; // Unique alphanumeric code (e.g. VALV-ESF-01)
  name: string; // Technical name
  commercialName?: string; // Popular/commercial description
  category: StockCategory;
  description?: string;
  unit: StockUnit;
  currentStock: number; // Physical balance
  minStock: number; // Safety / critical trigger
  location?: string; // Physical warehouse shelf / bin
  supplier?: string; // Preferred supplier
  notes?: string;
  status: 'active' | 'inactive';
  createdBy?: string;
  createdByUid?: string;
  createdAt?: any;
  updatedAt?: any;
}

export type StockMovementType = 'ENTRADA' | 'SAIDA' | 'AJUSTE' | 'ESTORNO';

export interface StockMovement {
  id: string;
  type: StockMovementType;
  itemId: string;
  itemSku: string;
  itemName: string;
  quantity: number;
  unit: StockUnit;
  previousStock: number;
  newStock: number;
  
  // Document and party details
  documentNumber?: string; // NF-e, OS, Requisição
  date: string; // YYYY-MM-DD
  supplier?: string; // Inbound supplier
  sector?: string; // Outbound requesting sector
  recipient?: string; // Person who took the material
  reason: string; // Purpose, destination, observation
  
  // Batch & Quality
  batchNumber?: string;
  expirationDate?: string;
  notes?: string;
  
  // Reversal tracking
  isReversed?: boolean;
  reversedMovementId?: string;
  reversalReason?: string;
  reversedAt?: any;
  reversedBy?: string;

  userId: string;
  userName: string;
  createdAt: any;
}

export interface InboundItemDraft {
  itemId: string;
  sku: string;
  name: string;
  unit: StockUnit;
  quantity: number;
  batchNumber?: string;
  expirationDate?: string;
}

export interface OutboundItemDraft {
  itemId: string;
  sku: string;
  name: string;
  unit: StockUnit;
  currentStock: number;
  quantity: number;
}
