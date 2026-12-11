import { Timestamp } from 'firebase/firestore';
import { OperationalChecklistData, ChecklistModelType } from './checklists';

export type UserRole = 'moderator' | 'admin' | 'user';

export type ModuleKey = 
  | 'dashboard' 
  | 'orders' 
  | 'fleet' 
  | 'decontamination' 
  | 'checklists'
  | 'stock'
  | 'rnc'
  | 'clients' 
  | 'equipments' 
  | 'approvals' 
  | 'access' 
  | 'settings' 
  | 'audits';

export interface RoleVisibility {
  moderator: boolean;
  admin: boolean;
  user: boolean;
}

export type ModuleVisibilityConfig = {
  dashboard: RoleVisibility;
  orders: RoleVisibility;
  fleet: RoleVisibility;
  decontamination: RoleVisibility;
  checklists: RoleVisibility;
  stock: RoleVisibility;
  rnc: RoleVisibility;
  clients: RoleVisibility;
  equipments: RoleVisibility;
};

export const DEFAULT_MODULE_VISIBILITY: ModuleVisibilityConfig = {
  dashboard: { moderator: true, admin: false, user: false },
  orders: { moderator: true, admin: false, user: false },
  fleet: { moderator: true, admin: false, user: false },
  decontamination: { moderator: true, admin: true, user: true },
  checklists: { moderator: true, admin: true, user: true },
  stock: { moderator: true, admin: false, user: false },
  rnc: { moderator: true, admin: false, user: false },
  clients: { moderator: true, admin: true, user: false },
  equipments: { moderator: true, admin: true, user: true },
};

export function normalizeUserRole(rawRole: unknown): UserRole {
  const normalized = String(rawRole || 'user').trim().toLowerCase();
  if (normalized === 'moderator' || normalized === 'moderador') return 'moderator';
  if (normalized === 'admin' || normalized === 'adm' || normalized === 'administrador') return 'admin';
  return 'user';
}

export function normalizeModuleVisibility(raw?: any): ModuleVisibilityConfig {
  const keys: (keyof ModuleVisibilityConfig)[] = [
    'dashboard',
    'orders',
    'fleet',
    'decontamination',
    'checklists',
    'stock',
    'rnc',
    'clients',
    'equipments',
  ];

  const normalized = {} as ModuleVisibilityConfig;
  for (const key of keys) {
    const fallback = DEFAULT_MODULE_VISIBILITY[key];
    const entry = raw && typeof raw === 'object' ? raw[key] : undefined;
    normalized[key] = {
      moderator: true,
      admin: typeof entry?.admin === 'boolean' ? entry.admin : fallback.admin,
      user: typeof entry?.user === 'boolean' ? entry.user : fallback.user,
    };
  }
  return normalized;
}

export interface DeletionRequest {
  id: string;
  requestedBy: string;
  requestedByUid: string;
  userRole: UserRole;
  requestedAt: any;
  itemType: string;
  itemId: string;
  itemCollection: string;
  itemName: string;
  reason: string;
  status: 'Pendente' | 'Aprovada' | 'Rejeitada' | 'Cancelada';
  decidedBy?: string;
  decidedAt?: any;
  rejectionReason?: string;
}

export interface AuditLog {
  id: string;
  action: 'LOGIN' | 'LOGOUT' | 'CREATE' | 'UPDATE' | 'DELETE' | 'REQUEST_DELETE' | 'APPROVE_DELETE' | 'REJECT_DELETE' | 'APPROVE_OS' | 'PERMISSION_CHANGE';
  module: string;
  targetId: string;
  details: string;
  userName: string;
  userEmail: string;
  userRole: string;
  timestamp: any;
}

export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  type: 'deletion_request' | 'approval' | 'rejection' | 'permission_change';
  targetRole?: UserRole;
  targetUid?: string;
  read: boolean;
  createdAt: any;
}

export interface Client {
  id: string;
  cnpj: string;
  razaoSocial: string;
  userId: string;
  createdAt: Timestamp;
}

export interface Equipment {
  id?: string;
  tag: string;
  family: string;
  subFamily?: string | null;
  userId?: string;
  createdAt?: any;
}

export * from './fleet';
export * from './stock';
export * from './rnc';

export interface AppUser {
  id: string;
  email: string;
  username?: string;
  name: string;
  role: UserRole;
  status: 'active' | 'inactive';
  jobTitle?: string; // Cargo do usuário (ex: Inspetor de Qualidade, Engenheiro Mecânico)
  signatureUrl?: string; // Assinatura Digital (PNG com fundo transparente / base64)
  passwordHash?: string;
  mustChangePassword?: boolean;
  isFirstLoginCompleted?: boolean;
  createdAt: any;
  updatedAt?: any;
  lastLoginAt?: any;
  migratedToUid?: string;
  roleUpdatedAt?: any;
  roleUpdatedByModerator?: boolean;
}

export interface InspectionCheck {
  status: 'OK' | 'NA' | 'NC';
  value?: string;
}

export interface ServiceOrder {
  id: string;
  equipmentNumber: string;
  family: string;
  subFamily?: string;
  clientId: string;
  startDate: any;
  endDate?: any;
  status: 'Em Manutenção' | 'Concluído';
  priority?: 'Baixa' | 'Média' | 'Alta' | 'Urgente';
  maintenanceScope?: string;
  leadTime?: number;
  userId: string;
  createdAt: any;
  createdBy?: string;
  maintenanceTechnician?: string;
  closedBy?: string;
  slingCheck?: InspectionCheck;
  damagedSlingCheck?: InspectionCheck;
  excessiveCorrosionCheck?: InspectionCheck;
  primaryStructureCheck?: InspectionCheck;
  secondaryStructureCheck?: InspectionCheck;
  damagedBagCheck?: InspectionCheck;
  bottomCheck?: InspectionCheck;
  roofCheck?: InspectionCheck;
  tieDownPointCheck?: InspectionCheck;
  doorCheck?: InspectionCheck;
  lidCheck?: InspectionCheck;
  leverCheck?: InspectionCheck;
  leverSupportCheck?: InspectionCheck;
  roundHeadRivetCheck?: InspectionCheck;
  clawCheck?: InspectionCheck;
  retainerCheck?: InspectionCheck;
  rodCheck?: InspectionCheck;
  simpleRodSupportCheck?: InspectionCheck;
  specialRodSupportCheck?: InspectionCheck;
  rodLockCheck?: InspectionCheck;
  hingeCheck?: InspectionCheck;
  reworkCheck?: InspectionCheck;
  checklistModel?: ChecklistModelType;
  checklistData?: OperationalChecklistData;
}
