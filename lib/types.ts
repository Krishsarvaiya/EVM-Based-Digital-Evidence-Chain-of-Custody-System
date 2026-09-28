export enum CustodyStatus {
  CheckedIn = 0,
  TransferRequested = 1,
  TransferApproved = 2,
}

export interface CustodyRecord {
  custodian: string;
  ipfsHash: string;
  timestamp: number;
  statusNote: string;
}

export interface EvidenceOnChain {
  evidenceId: string;
  encryptedMetadataHash: string;
  currentCustodian: string;
  assignedIO: string;
  status: CustodyStatus;
  pendingCustodian: string;
  recordCount: number;
  createdAt: number;
}

export interface SensitiveDetails {
  description: string;
  incidentLocation: string;
  collectingOfficerName: string;
  badgeNumber: string;
  caseNotes: string;
  collectionTimestamp: string;
  tamperSealNumber: string;
  evidenceCategory: string;
}

export interface EncryptedEvidenceMetadata {
  evidenceId: string;
  caseNumber: string;
  encryptedDetails: string; // AES-256 encrypted JSON string of SensitiveDetails
  initialImageCid: string;
  initialImageHash: string; // SHA-256 multihash of the original image
  timestamp: number;
}

export interface DecryptedEvidenceMetadata {
  evidenceId: string;
  caseNumber: string;
  initialImageCid: string;
  initialImageHash?: string;
  timestamp: number;
  details: SensitiveDetails;
}

export interface UserRoles {
  isAdmin: boolean;
  isOfficer: boolean;
  isCustodian: boolean;
  isAuditor: boolean;
  rawAddress: string;
}

export type TxStep =
  | "idle"
  | "preparing"
  | "waiting_wallet"
  | "submitted"
  | "confirming"
  | "confirmed"
  | "error";

export interface TxStatus {
  step: TxStep;
  message: string;
  txHash?: string;
  error?: string;
}
