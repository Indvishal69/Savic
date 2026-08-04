// ============================================================
// Domain Types
// ============================================================

export interface Domain {
  id: string;
  name: string;
  isActive: boolean;
  mxStatus: string;
  expiryMins: number;
  priority: number;
}

export interface DomainOption {
  id: string;
  name: string;
  label: string;        // "@tempmailpro.com"
  expiryMins: number;
}
