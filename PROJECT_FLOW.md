# EVM-Based Digital Evidence Chain of Custody System
## Complete Project Flow — Stage-wise Implementation Guide

> **Version:** 1.0 | **Network:** Hardhat Localhost (Chain ID: 31337)
> **Stack:** Next.js 14 · Hardhat · Solidity · OpenZeppelin · Ethers.js · Pinata IPFS · AES-256

---

## 📐 System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js 14)                        │
│   /register  /transfer  /receive  /audit  /admin  /evidence/:id     │
└───────────────────────┬─────────────────────────────────────────────┘
                        │  ethers.js (BrowserProvider)
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│              MetaMask Wallet (Browser Extension)                     │
│         Signs transactions · Manages accounts · Role-gated          │
└───────────────────────┬─────────────────────────────────────────────┘
                        │  JSON-RPC (http://127.0.0.1:8545)
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│         Hardhat Local EVM Node (npm run blockchain:node)            │
│         Chain ID: 31337 · 20 pre-funded accounts (10,000 ETH each)  │
└───────────────────────┬─────────────────────────────────────────────┘
                        │  Deployed Smart Contract
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│   EvidenceChainOfCustody.sol (OpenZeppelin AccessControl + RBAC)    │
│   Address: 0x5FbDB2315678afecb367f032d93F642f64180aa3              │
└─────────────────────────────────────────────────────────────────────┘
                        │  IPFS CIDs (off-chain metadata + photos)
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│               Pinata IPFS (or local mock in dev)                    │
│       Stores: Encrypted metadata JSON · Condition photos            │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🔐 Role-Based Access Control (RBAC)

The system uses **OpenZeppelin AccessControl** with 4 on-chain roles:

| Role | Hash | Who Holds It | Permissions |
|------|------|--------------|-------------|
| `DEFAULT_ADMIN_ROLE` | `0x000...000` | Account 0 (Deployer) | Grant/revoke all roles |
| `OFFICER_ROLE` | `keccak256("OFFICER_ROLE")` | Account 0 + Account 1 | Register evidence, Approve transfers |
| `CUSTODIAN_ROLE` | `keccak256("CUSTODIAN_ROLE")` | Account 2 | Request & Confirm custody transfers |
| `AUDITOR_ROLE` | `keccak256("AUDITOR_ROLE")` | Account 3 | Read-only audit access |

### Deploy-time Role Assignment (auto-granted by `deploy.ts`)
```
Account 0 (Deployer) → DEFAULT_ADMIN_ROLE + OFFICER_ROLE + AUDITOR_ROLE
Account 1            → OFFICER_ROLE
Account 2            → CUSTODIAN_ROLE
Account 3            → AUDITOR_ROLE
```

> ⚠️ **IMPORTANT:** MetaMask "Imported Accounts" are NOT the same as Hardhat's built-in accounts.
> If using imported MetaMask accounts, you must manually grant roles via the **Admin Console** (`/admin`).

---

## 🚀 Initial Setup (One-Time)

### Step 1 — Install Dependencies
```bash
npm install
```

### Step 2 — Configure Environment
```bash
cp .env.example .env.local
# Required fields:
# NEXT_PUBLIC_CHAIN_ID=31337
# NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545
# PINATA_API_KEY=your_pinata_key
# PINATA_SECRET_API_KEY=your_secret
```

### Step 3 — Compile Smart Contract
```bash
npm run blockchain:build
# Generates: artifacts/ + typechain-types/
```

### Step 4 — Run Smart Contract Tests (26 tests)
```bash
npm run blockchain:test
# Expected: 26 passing
```

### Step 5 — Start Local Blockchain Node (Terminal 1)
```bash
npm run blockchain:node
# Starts Hardhat EVM at http://127.0.0.1:8545
```

### Step 6 — Deploy Smart Contract (Terminal 2)
```bash
npm run blockchain:deploy
# Deploys contract, grants roles, saves contractConfig.json
```

### Step 7 — Start Frontend (Terminal 2)
```bash
npm run dev
# Next.js app at http://localhost:3000
```

### Step 8 — Configure MetaMask
1. Add Network: RPC `http://127.0.0.1:8545`, Chain ID `31337`
2. Import Hardhat accounts OR use your own and grant roles via `/admin`

---

## 🔄 Evidence Lifecycle State Machine

```
                    ┌─────────────────┐
                    │   [0] CheckedIn  │ ◄──────────────────────┐
                    └────────┬────────┘                         │
                             │ requestCustodyTransfer()          │
                             │ (CUSTODIAN_ROLE)                  │
                             ▼                                   │
                    ┌──────────────────────┐    cancelTransfer() │
                    │ [1] TransferRequested │──────────────────► │
                    └────────┬─────────────┘                     │
                             │ approveTransfer()                  │
                             │ (OFFICER / currentCustodian)      │
                             ▼                                   │
                    ┌──────────────────────┐    cancelTransfer() │
                    │ [2] TransferApproved  │──────────────────► │
                    └────────┬─────────────┘                     │
                             │ confirmReceipt()                  │
                             │ (pendingCustodian only)           │
                             └───────────────────────────────────┘
                        (status → CheckedIn, custodian updated,
                         new CustodyRecord appended to history)
```

---

## 📋 Stage 0 — Admin Console (Setup Roles)

**URL:** `http://localhost:3000/admin`
**Who:** Account 0 (DEFAULT_ADMIN_ROLE)
**Purpose:** Grant or revoke roles for any wallet address

### Actions Available
| Action | Function Called | Required Role |
|--------|----------------|---------------|
| Grant OFFICER_ROLE | `grantRole(OFFICER_ROLE, address)` | ADMIN |
| Grant CUSTODIAN_ROLE | `grantRole(CUSTODIAN_ROLE, address)` | ADMIN |
| Grant AUDITOR_ROLE | `grantRole(AUDITOR_ROLE, address)` | ADMIN |
| Revoke any role | `revokeRole(role, address)` | ADMIN |

### How to Grant a Role
1. Connect MetaMask as **Account 0**
2. Navigate to `/admin`
3. Paste the target wallet address
4. Select the role
5. Click **Grant Role** → Confirm in MetaMask

---

## 📋 Stage 1 — Evidence Registration

**URL:** `http://localhost:3000/register`
**Who:** Account with `OFFICER_ROLE`
**Smart Contract Function:** `registerEvidence(evidenceId, metadataCID, initialMediaCID)`

### What Happens Technically
```
1. Officer fills registration form in browser
2. Frontend AES-256 encrypts sensitive metadata JSON using secret passphrase
   ciphertext = AES.encrypt(JSON.stringify(sensitiveDetails), secretKey)
3. Encrypted metadata JSON uploaded to IPFS via Pinata
   → returns: encryptedMetadataCID (e.g. "QmXyz...")
4. Scene photo uploaded to IPFS via Pinata
   → returns: initialMediaCID (e.g. "QmAbc...")
5. SHA-256 hash of photo computed client-side for integrity baseline
6. officer.registerEvidence(evidenceId, encryptedMetadataCID, initialMediaCID)
   → EvidenceRegistered event emitted on-chain
7. On-chain state created:
   - evidenceId: "ITEM-XXXX"
   - encryptedMetadataHash: "QmXyz..."
   - currentCustodian: officer.address
   - assignedIO: officer.address
   - status: 0 (CheckedIn)
   - pendingCustodian: 0x000...000 (none)
   - recordCount: 1
   - custodyHistory[0]: { custodian, ipfsHash, timestamp, "Initial Registration and Intake" }
```

### Form Fields
| Field | Description | Example |
|-------|-------------|---------|
| Evidence ID * | Unique case item identifier | `ITEM-4402` |
| Case Number | Police case reference | `CASE-2026-4402` |
| Description | What the item is | `Seized iPhone 15 Pro` |
| Incident Location | Where seized | `Terminal 2, IGI Airport` |
| Officer Name | Collecting officer | `Det. Sarah Connor` |
| Badge Number | Officer ID | `BADGE-9941` |
| Tamper Seal | Seal applied to item | `SEAL-883921` |
| Evidence Category | Type of evidence | `Mobile Device` |
| **Secret Passphrase** | AES-256 encryption key | `YourPassphrase!` |
| Scene Photo | Initial condition photo | Upload file |

> 🔑 **SAVE THE PASSPHRASE!** It is never stored. Without it, encrypted metadata cannot be decrypted.

### On-Chain Validations
- Evidence ID must be non-empty
- Metadata CID must be non-empty
- Initial media CID must be non-empty
- Evidence ID must not already exist (no duplicates)
- Caller must have `OFFICER_ROLE`

### Success State
```json
{
  "evidenceId": "ITEM-4402",
  "status": 0,
  "currentCustodian": "0xf39Fd6...Officer",
  "assignedIO": "0xf39Fd6...Officer",
  "pendingCustodian": "0x000...000",
  "recordCount": 1
}
```

---

## 📋 Stage 2 — Custody Transfer Request

**URL:** `http://localhost:3000/transfer` → **"Request Custody"** tab
**Who:** Account with `CUSTODIAN_ROLE`
**Smart Contract Function:** `requestCustodyTransfer(evidenceId)`

### What Happens Technically
```
1. Custodian (forensic lab analyst, evidence room officer) opens /transfer
2. Enters the Evidence ID of item they want to receive
3. contract.requestCustodyTransfer("ITEM-XXXX")
   → Validates: evidence exists, status == CheckedIn, caller != currentCustodian
   → Sets: status = 1 (TransferRequested)
   → Sets: pendingCustodian = custodian.address
   → Emits: TransferRequested(evidenceId, from, to, timestamp)
```

### Form Fields
| Field | Value |
|-------|-------|
| Target Evidence ID * | `ITEM-4402` |

### On-Chain Validations
- Evidence must exist
- Status must be `CheckedIn` (0)
- Caller must NOT be the current custodian
- Caller must have `CUSTODIAN_ROLE`

### Success State
```json
{
  "status": 1,
  "pendingCustodian": "0x3C44...Custodian",
  "currentCustodian": "0xf39Fd6...Officer (unchanged)"
}
```

### Error Cases
| Error Message | Cause |
|--------------|-------|
| `"Evidence not available for transfer"` | Item already in TransferRequested or TransferApproved |
| `"Caller already current custodian"` | You already hold custody |
| `"Evidence does not exist"` | Wrong Evidence ID |
| `AccessControlUnauthorizedAccount` | Wallet lacks CUSTODIAN_ROLE |

---

## 📋 Stage 3 — Officer Approval

**URL:** `http://localhost:3000/transfer` → **"Pending Authorizations"** tab
**Who:** `assignedIO` OR `currentCustodian` OR `DEFAULT_ADMIN_ROLE`
**Smart Contract Function:** `approveTransfer(evidenceId)`

### What Happens Technically
```
1. Officer opens "Pending Authorizations" tab
   → Frontend fetches all IDs with status == TransferRequested
   → Lists all items awaiting officer approval
2. Officer clicks "Approve Transfer" on ITEM-XXXX
3. contract.approveTransfer("ITEM-XXXX")
   → Validates: status == TransferRequested
   → Validates: caller is assignedIO, currentCustodian, or Admin
   → Sets: status = 2 (TransferApproved)
   → Emits: TransferApproved(evidenceId, approver, pendingCustodian, timestamp)
```

### Who Can Approve
```
✅ Assigned IO (officer who registered the evidence)
✅ Current custodian (the person currently holding it)
✅ DEFAULT_ADMIN_ROLE
❌ Anyone else → reverts "Unauthorized approval"
```

### Success State
```json
{
  "status": 2,
  "pendingCustodian": "0x3C44...Custodian (still set)",
  "currentCustodian": "0xf39Fd6...Officer (not yet changed)"
}
```

### Cancel Option
- Click **"Reject"** → calls `cancelTransferRequest(evidenceId)`
- Status resets to `CheckedIn` (0)
- `pendingCustodian` clears to `0x000...000`

---

## 📋 Stage 4 — Receipt Confirmation with Proof of Condition

**URL:** `http://localhost:3000/receive`
**Who:** The exact `pendingCustodian` wallet
**Smart Contract Function:** `confirmReceipt(evidenceId, proofIpfsCID, statusNote)`

### What Happens Technically
```
1. Receiving custodian opens /receive
   → Frontend lists all items where status == TransferApproved
     AND pendingCustodian == connected wallet address
2. Custodian physically inspects the evidence item:
   - Checks tamper seal is intact
   - Takes mandatory condition photograph
3. Condition photo is uploaded to IPFS → returns proofCID
4. Custodian enters status note (condition description)
5. contract.confirmReceipt("ITEM-XXXX", proofCID, "Seal intact, package undamaged")
   → Validates: status == TransferApproved
   → Validates: caller == pendingCustodian (exact match)
   → Validates: proofIpfsCID is non-empty (photo is mandatory!)
   → Sets: currentCustodian = pendingCustodian (ownership transfers!)
   → Sets: pendingCustodian = 0x000...000 (cleared)
   → Sets: status = 0 (CheckedIn — new custodian now holds item)
   → Appends: custodyHistory[n] = { custodian, proofCID, timestamp, statusNote }
   → Increments: recordCount
   → Emits: CustodyConfirmed(evidenceId, newCustodian, proofCID, note, timestamp)
```

### Form Fields
| Field | Value |
|-------|-------|
| Evidence ID | Auto-selected from approved list |
| Condition Photo | Upload photo (MANDATORY) |
| Status Note | Describe condition on receipt |

### Example Status Notes
```
"Seized iPhone received at CFSL. Faraday bag seal #4402-A intact. Powered off state confirmed."
"HDD received at Digital Forensics Lab. Tamper seal SEAL-2026-RJ7 verified intact. Write-blocker applied."
"USB drives received at Courtroom Vault, Room 3B. Original packaging intact. Bar code tag 77319 verified."
```

### On-Chain Validations
- Evidence must exist
- Status must be `TransferApproved` (2)
- Caller must be the exact `pendingCustodian`
- `proofIpfsCID` must be non-empty

### Success State
```json
{
  "status": 0,
  "currentCustodian": "0x3C44...Custodian (new owner!)",
  "pendingCustodian": "0x000...000 (cleared)",
  "recordCount": 2,
  "custodyHistory": [
    { "custodian": "Officer", "note": "Initial Registration and Intake", "ipfsHash": "QmInitial..." },
    { "custodian": "Custodian", "note": "Seal intact, package undamaged", "ipfsHash": "QmProof..." }
  ]
}
```

---

## 📋 Stage 5 — Judicial Audit & Integrity Verification

**URL:** `http://localhost:3000/audit`
**Who:** Any account (read-only; typically AUDITOR_ROLE)
**Smart Contract Functions:** `getEvidence()`, `getCustodyHistory()`, `evidenceExists()`

### What Happens Technically
```
1. Auditor opens /audit and enters Evidence ID
2. Frontend calls:
   - contract.getEvidence(evidenceId) → current state
   - contract.getCustodyHistory(evidenceId) → full immutable history array
   - fetchIPFSJSON(encryptedMetadataCID) → encrypted metadata from IPFS
3. IntegrityChecker component runs SHA-256 bitstream verification:
   - Downloads original scene photo from IPFS
   - Re-computes SHA-256 hash
   - Compares against baseline hash stored at registration
   - Reports: PASS (file unchanged) or FAIL (tampered/corrupted)
4. EvidenceTimeline renders complete chain of custody visually
```

### What the Auditor Sees
| Section | Information |
|---------|-------------|
| **Integrity Engine** | SHA-256 hash match status (PASS/FAIL) |
| **Current Status** | CheckedIn / TransferRequested / TransferApproved |
| **Current Custodian** | Wallet address of who currently holds the item |
| **Custody History** | Immutable timeline of every handover with timestamps |
| **Each Record** | Custodian address, IPFS proof photo CID, timestamp, condition note |

### Integrity Verification Logic
```typescript
// 1. Fetch original photo bytes from IPFS
const imageBytes = await fetch(ipfsGatewayUrl + imageCID);

// 2. Recompute SHA-256
const recomputedHash = CryptoJS.SHA256(wordArray).toString(Hex);

// 3. Compare with baseline stored at registration
if (recomputedHash === expectedHash) {
  // ✅ INTEGRITY VERIFIED — file has not been altered since seizure
} else {
  // ❌ INTEGRITY FAILED — file has been modified (evidence tampered!)
}
```

---

## 🧪 Sample Test Cases

### Test Case 1: Airport Mobile Device Seizure
```
Evidence ID:    ITEM-4402
Case Number:    CASE-2026-4402
Item:           Seized Encrypted Smartphone (iPhone 15 Pro)
Location:       Terminal 2, Chhatrapati Shivaji Maharaj International Airport
Officer:        Det. Sarah Connor | BADGE-9941
Seal:           SEAL-883921
Passphrase:     MobileForensic#2026
```

### Test Case 2: Corporate Financial Fraud — Server HDD
```
Evidence ID:    ITEM-7731
Case Number:    CASE-2026-7731
Item:           Dell PowerEdge 4TB SATA Server HDD
Location:       Server Room, Floor 3, Meridian Finance Corp, Nariman Point
Officer:        Det. Raj Mehta | BADGE-4421
Seal:           SEAL-2026-RJ7
Passphrase:     FinancialFraud@Meridian2026
```

### Test Case 3: Drug Trafficking USB Drives
```
Evidence ID:    ITEM-9912
Case Number:    CASE-2026-9912
Item:           3x SanDisk Ultra 128GB USB Drives
Location:       Container 7, JNPT Port, Nhava Sheva
Officer:        Insp. Priya Sharma | BADGE-7712
Seal:           SEAL-PORT-991
Passphrase:     DrugTrafficking@JNPT2026
```

---

## 🔗 URL Reference

| URL | Role Required | Purpose |
|-----|---------------|---------|
| `/` | Any | Home dashboard — overview of all evidence |
| `/register` | OFFICER_ROLE | Register new evidence item |
| `/transfer` | CUSTODIAN (request) / OFFICER (approve) | Submit & approve custody transfers |
| `/receive` | CUSTODIAN_ROLE (pendingCustodian only) | Confirm receipt with proof photo |
| `/audit` | Any (read-only) | Judicial audit, integrity verification |
| `/admin` | DEFAULT_ADMIN_ROLE | Grant/revoke roles |
| `/evidence/:id` | Any | View full details of a specific evidence item |

---

## 🏗️ Smart Contract Function Reference

**File:** `contracts/EvidenceChainOfCustody.sol`

### Core Functions

| Function | Role Required | Description |
|----------|--------------|-------------|
| `registerEvidence(id, metaCID, mediaCID)` | OFFICER | Mint new evidence record |
| `requestCustodyTransfer(id)` | CUSTODIAN | Request to take custody |
| `approveTransfer(id)` | OFFICER / currentCustodian / ADMIN | Authorize handover |
| `cancelTransferRequest(id)` | OFFICER / pendingCustodian / ADMIN | Cancel pending transfer |
| `confirmReceipt(id, proofCID, note)` | pendingCustodian only | Confirm physical receipt |
| `getEvidence(id)` | Anyone (view) | Read current evidence state |
| `getCustodyHistory(id)` | Anyone (view) | Read full custody history array |
| `getAllEvidenceIds()` | Anyone (view) | List all registered evidence IDs |
| `evidenceExists(id)` | Anyone (view) | Check if evidence ID is registered |
| `grantRole(role, address)` | ADMIN | Assign role to wallet |
| `revokeRole(role, address)` | ADMIN | Remove role from wallet |

### Events Emitted

| Event | Triggered By | Parameters |
|-------|-------------|------------|
| `EvidenceRegistered` | `registerEvidence()` | evidenceId, io, metaCID, mediaCID, timestamp |
| `TransferRequested` | `requestCustodyTransfer()` | evidenceId, from, to, timestamp |
| `TransferApproved` | `approveTransfer()` | evidenceId, approver, pendingCustodian, timestamp |
| `TransferCancelled` | `cancelTransferRequest()` | evidenceId, canceller, timestamp |
| `CustodyConfirmed` | `confirmReceipt()` | evidenceId, newCustodian, proofCID, note, timestamp |

---

## 🔧 NPM Scripts Reference

```bash
npm install               # Install all dependencies
npm run blockchain:build  # Compile Solidity + generate TypeChain types
npm run blockchain:test   # Run all 26 unit + integration tests
npm run blockchain:node   # Start local Hardhat EVM node (Terminal 1)
npm run blockchain:deploy # Deploy contract + setup roles + save config
npm run dev               # Start Next.js frontend (Terminal 2)
npm run test:e2e          # Run E2E browser tests with Playwright
npm run lint              # ESLint check
```

---

## ⚠️ Common Issues & Fixes

| Problem | Cause | Fix |
|---------|-------|-----|
| "CUSTODIAN_ROLE warning" on transfer page | MetaMask account lacks role | Go to `/admin` → Grant CUSTODIAN_ROLE to that address |
| "Insufficient funds" when confirming | MetaMask account has 0 ETH | Send ETH from Account 0 to target account via MetaMask Send |
| "Evidence not available for transfer" | Item already in TransferRequested state | Cancel existing request first, or wait for it to complete |
| StackOverflow errors in Hardhat logs | Harmless — MetaMask gas simulation quirk on HTTP | Ignore, proceed normally |
| "Calling account which is not a contract" | Harmless — ETH send to wallet address | Ignore, expected behavior |
| Contract functions return nothing | Wrong contract address in config | Check `NEXT_PUBLIC_CONTRACT_ADDRESS` or `contractConfig.json` |
| "No pending transfer requests" on /receive | Transfer not yet approved by Officer | Complete Stage 3 first |
| MetaMask shows "Review alert" | HTTP (not HTTPS) on localhost | Click Review alert → Accept risk → Confirm |
| Role not showing after grant | Stale wallet context | Press F5 to refresh page |

---

## 📁 Key Files Reference

```
Chain-of-Custody/
├── contracts/
│   └── EvidenceChainOfCustody.sol          ← Smart contract (core logic)
├── scripts/
│   └── deploy.ts                            ← Deploys contract + assigns roles
├── test/
│   ├── EvidenceChainOfCustody.test.ts       ← 26 unit tests
│   └── e2e-workflow.test.ts                 ← Full lifecycle integration test
├── lib/
│   ├── blockchain/
│   │   ├── client.ts                        ← ethers.js contract interface
│   │   └── contractConfig.json              ← Deployed address + ABI (auto-generated)
│   ├── encryption/
│   │   └── crypto.ts                        ← AES-256 encrypt/decrypt helpers
│   ├── ipfs/
│   │   └── client.ts                        ← Pinata IPFS upload/fetch
│   └── types.ts                             ← Shared TypeScript interfaces
├── app/
│   ├── page.tsx                             ← Home — Evidence Ledger
│   ├── register/page.tsx                    ← Stage 1: Register evidence
│   ├── transfer/page.tsx                    ← Stage 2 + 3: Request & Approve
│   ├── receive/page.tsx                     ← Stage 4: Confirm receipt
│   ├── audit/page.tsx                       ← Stage 5: Judicial audit
│   ├── admin/page.tsx                       ← Role management
│   └── evidence/[id]/page.tsx               ← Evidence detail view
├── components/
│   ├── wallet/WalletContext.tsx             ← MetaMask connection + role detection
│   ├── evidence/IntegrityChecker.tsx        ← SHA-256 bitstream verification
│   ├── timeline/EvidenceTimeline.tsx        ← Custody history visualization
│   └── TransactionModal.tsx                 ← Transaction status overlay
└── PROJECT_FLOW.md                          ← This document
```

---

*EVM-Based Digital Evidence Chain of Custody System*
*Contract: `0x5FbDB2315678afecb367f032d93F642f64180aa3`*
*Network: Hardhat Localhost · Chain ID: 31337 · RPC: http://127.0.0.1:8545*
