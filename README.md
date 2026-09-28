# EVM-Based Digital Evidence Chain of Custody System

An enterprise-grade, cryptographically verifiable, decentralized Digital Evidence Chain of Custody (CoC) platform engineered for law enforcement agencies, forensic laboratories, and judicial authorities.

The system replaces legacy centralized infrastructure with Solidity smart contracts on an EVM-compatible layer (Localhost / Polygon / Base / Arbitrum), OpenZeppelin Role-Based Access Control (RBAC), client-side AES-256 metadata encryption, IPFS content-addressed storage (Pinata), and mandatory photographic proof-of-condition verification for physical handovers.

---

## 1. Project Overview & Architecture

### System Flow
```
+-----------------------------------------------------------------------------------+
|                                  USER LAYER                                       |
|  [ Admin / Registrar ]   [ Investigating Officer ]   [ Custodian ]   [ Court / Auditor ]
+-----------------------------------------+-----------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
|                            WEB APPLICATION (Next.js 14)                           |
|  - AES-256 Client Encryption (crypto-js)       - Ethers.js v6 Web3 Middleware     |
|  - HTML5 & WebRTC Camera Capture Engine        - Real-Time Transaction Status Modal|
+-----------------------------------------+-----------------------------------------+
                    |                                       |
                    v                                       v
+---------------------------------------+   +---------------------------------------+
|           OFF-CHAIN STORAGE           |   |            ON-CHAIN LEDGER            |
|         (IPFS via Pinata SDK)         |   |         (EVM Smart Contract)          |
|                                       |   |                                       |
| - Encrypted Metadata JSON             |   | - EvidenceChainOfCustody.sol          |
| - Initial Evidence Photograph         |   | - OpenZeppelin AccessControl (RBAC)   |
| - Proof-of-Condition Handover Photos  |   | - Strict Handover State Machine       |
| - SHA-256 Content-Addressed CIDs      |   | - Immutable Event Logs                |
+---------------------------------------+   +---------------------------------------+
```

---

## 2. Technology Stack

* **Blockchain & Smart Contracts**: Solidity `v0.8.20`, OpenZeppelin Contracts `v5.0.2`, Hardhat `v2.22.10`, Ethers.js `v6.13.2`.
* **Frontend**: Next.js `14.2` (App Router, Server Components & Static Prerendering), React `18.3`, Tailwind CSS `3.4`, Lucide React icons.
* **Storage**: IPFS Content-Addressed Storage (`pinata-web3`, Pinata REST API, with fallback verified local IPFS mock caching for offline local development).
* **Data Security**: Client-Side AES-256 Symmetric Encryption (`crypto-js`) for confidential case notes, incident locations, and officer details.
* **Camera Capture**: HTML5 `<input type="file" accept="image/*" capture="environment">` and direct WebRTC `getUserMedia` camera stream with instant snapshot preview and IPFS pinning.

---

## 3. Directory Structure

```text
digital-evidence-coc/
├── app/
│   ├── layout.tsx                   # Global application layout with WalletProvider & Navbar
│   ├── page.tsx                     # Platform homepage with metrics and role portals
│   ├── evidence/
│   │   ├── page.tsx                 # Full forensic evidence registry & search
│   │   └── [id]/page.tsx            # Dedicated evidence details, decryption, & timeline
│   ├── register/
│   │   └── page.tsx                 # Officer evidence intake & client AES-256 encryption
│   ├── transfer/
│   │   └── page.tsx                 # Custodian transfer request & Officer approval
│   ├── receive/
│   │   └── page.tsx                 # Receiving custodian camera proof & receipt confirmation
│   ├── audit/
│   │   └── page.tsx                 # Judicial official portal & integrity verification tool
│   ├── admin/
│   │   └── page.tsx                 # RBAC role management (grant/revoke permissions)
│   └── api/
│       └── ipfs/
│           ├── upload-file/route.ts # Secure file pinning to Pinata / local cache with 50MB limit
│           ├── upload-json/route.ts # Metadata pinning to Pinata / local cache with 5MB limit
│           └── [cid]/route.ts       # Content-addressed IPFS proxy gateway
├── components/
│   ├── Navbar.tsx                   # Responsive navigation with connected role badges
│   ├── TransactionModal.tsx         # Multi-step blockchain state transition modal
│   ├── camera/
│   │   └── CameraCapture.tsx        # Camera and file fallback snapshot capture engine
│   ├── evidence/
│   │   └── IntegrityChecker.tsx     # Cryptographic multihash integrity auditor
│   ├── timeline/
│   │   └── EvidenceTimeline.tsx     # Visual lifecycle timeline with photo comparison
│   └── wallet/
│       └── WalletContext.tsx        # EVM wallet authentication & role state provider
├── contracts/
│   └── EvidenceChainOfCustody.sol   # Solidity smart contract with strict state machine
├── scripts/
│   └── deploy.ts                    # Hardhat deployment script syncing ABI & address
├── test/
│   ├── EvidenceChainOfCustody.test.ts # 25 smart contract unit & security edge case tests
│   └── e2e-workflow.test.ts         # Full end-to-end Section 30 integration test
├── lib/
│   ├── blockchain/
│   │   ├── client.ts                # Ethers v6 client, dynamic network configuration, error parsers
│   │   └── contractConfig.json      # Auto-synced contract address and ABI
│   ├── encryption/
│   │   └── crypto.ts                # AES-256 encryption/decryption & SHA-256 hasher
│   ├── ipfs/
│   │   └── client.ts                # Client-side IPFS upload and gateway utilities
│   └── types.ts                     # TypeScript definitions for Evidence, Roles, & TxStatus
├── hardhat.config.ts                # Hardhat config with Sepolia, Amoy, & Arbitrum support
├── tsconfig.json
├── tailwind.config.js
├── .env.example                     # Documented environment variables
├── .env.local                       # Local development configuration
└── package.json
```

---

## 4. Key Architectural Improvements Over the Original PRD

The original PRD specification draft had critical state machine vulnerabilities that were corrected in this implementation:

1. **Strict 3-Stage State Machine (`CheckedIn` -> `TransferRequested` -> `TransferApproved` -> `CheckedIn`)**:
   - In the PRD draft, `approveTransfer()` only emitted an event and never altered the state enum (`e.status`). Consequently, `confirmReceipt()` could be invoked without approval.
   - **Correction**: We added `CustodyStatus.TransferApproved`. `approveTransfer()` sets `e.status = CustodyStatus.TransferApproved`, and `confirmReceipt()` strictly checks `require(e.status == CustodyStatus.TransferApproved)`.
2. **Preventing Self-Transfers & Transfer Collisions**:
   - Prevented current custodians from requesting transfer to themselves.
   - Prevented multiple conflicting pending transfer requests on items currently in transit.
3. **Mandatory Proof-of-Condition Check**:
   - `confirmReceipt()` explicitly requires a non-empty IPFS CID (`require(bytes(_proofIpfsHash).length > 0)`).
4. **Transfer Cancellation & Rejection**:
   - Added `cancelTransferRequest()` allowing the officer, current custodian, or pending custodian to cleanly abort an accidental or rejected transfer request.
5. **On-Chain Evidence Enumeration**:
   - Added `getAllEvidenceIds()` and `getEvidenceCount()` so the UI and court auditors can query all active evidence items on-chain without relying on centralized off-chain databases.

---

## 5. Security Architecture: Development vs. Production

### Client-Side Encryption
* **DEVELOPMENT MODE (Current)**:
  - Users explicitly provide a symmetric passphrase of at least 8 characters during evidence intake, or click "Generate Session Dev Key".
  - **No default or hardcoded secrets are shipped or committed.** All `NEXT_PUBLIC_*` default encryption variables have been removed to prevent exposing keys in client bundles.
  - Metadata is symmetrically encrypted client-side using AES-256 (`crypto-js`). Plaintext metadata is never placed on-chain or uploaded to IPFS.
  - During evidence inspection, confidential metadata remains locked until authorized personnel enter the passphrase.

> [!WARNING]
> **CRITICAL SECURITY REQUIREMENT FOR PRODUCTION DEPLOYMENTS:**
> The current symmetric client-side passphrase encryption is designed strictly for local testing, educational demonstrations, and MVP evaluation. **Production deployments must NOT rely on shared symmetric passphrases.** Real-world forensic systems must integrate an enterprise Key Management Service (AWS KMS, Google Cloud KMS, HashiCorp Vault), Hardware Security Modules (HSM, FIPS 140-2 Level 3), or Asymmetric Envelope Encryption (ECIES / RSA-OAEP) where payload keys are wrapped individually for each authorized officer, laboratory analyst, and court recipient.

### Current MVP Limitations
1. **Symmetric Passphrase Management**: Metadata encryption uses user-supplied symmetric AES-256 passphrases rather than recipient-specific public key envelope encryption (ECIES).
2. **Offline IPFS Fallback**: In the absence of Pinata cloud credentials, the system automatically falls back to an internal content-addressed local filesystem cache (`public/ipfs-mock/`).
3. **Camera Capture Environment**: WebRTC camera stream requires HTTPS or localhost; mobile browsers in production require valid TLS certificates to activate environment rear cameras.
4. **Single-Chain Settlement**: Current state machine operates on a single EVM settlement layer rather than a cross-chain proof-of-custody bridge.

### IPFS / Storage Security
* **DEVELOPMENT MODE**:
  - If Pinata API keys are omitted, the server API routes (`/api/ipfs/*`) compute deterministic SHA-256 content multihashes (CIDs) and cache files locally in `public/ipfs-mock/`.
  - File size limits (50 MB) and dangerous extension blocks (`.exe`, `.bat`, `.sh`, `.php`, etc.) prevent server abuse.
* **PRODUCTION MODE**:
  - Supply `PINATA_JWT` in server-only environment variables (`.env.local`).
  - Pinata private credentials are never exposed to browser bundles.

---

## 6. Prerequisites

* **Node.js**: `v18+` or `v20+` (tested on Node v24)
* **npm**: `v9+`
* **MetaMask** or any standard EVM browser extension

---

## 7. Environment Variables (`.env.local`)

```bash
# Blockchain Network Configuration (EVM Layer 2 / Localhost / Testnet)
NEXT_PUBLIC_CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_CHAIN_NAME="Hardhat Localhost"
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545
NEXT_PUBLIC_CURRENCY_SYMBOL=ETH
NEXT_PUBLIC_EXPLORER_URL=

# Testnet Deployment Secrets (Optional for testnet deploy via Hardhat, NEVER commit)
SEPOLIA_RPC_URL=
AMOY_RPC_URL=
ARBITRUM_SEPOLIA_RPC_URL=
PRIVATE_KEY=

# IPFS Storage Configuration (Server-Side Only - NEVER expose via NEXT_PUBLIC)
PINATA_JWT=
PINATA_API_KEY=
PINATA_SECRET_API_KEY=
NEXT_PUBLIC_PINATA_GATEWAY=https://gateway.pinata.cloud/ipfs/
```

---

## 8. Quick Start: Running the System Locally

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Run Automated Tests

#### Smart Contract Unit & Security Test Suite (26 Tests)
Execute the comprehensive test suite covering access control, state machine transitions, edge cases, and re-entrancy protection:
```bash
npm run blockchain:test
```

#### Real Browser End-to-End Validation Suite (Google Chrome)
Run the headless Google Chrome automated validation suite verifying Admin, Officer, Custodian, and Auditor workflows with real on-chain transactions:
```bash
npm run test:browser
```

### Step 3: Launch Local Hardhat EVM Node
In a dedicated terminal:
```bash
npm run blockchain:node
```
*This starts a local JSON-RPC node on `http://127.0.0.1:8545` with Chain ID `31337` and 20 funded test accounts.*

### Step 4: Deploy Smart Contract to Local Node
In another terminal:
```bash
npm run blockchain:deploy
```
*This deploys `EvidenceChainOfCustody.sol`, grants initial development roles to Hardhat test accounts, and updates `lib/blockchain/contractConfig.json` automatically.*

### Step 5: Start the Next.js Frontend
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 9. Deploying to an EVM Testnet (Sepolia, Amoy, Arbitrum)

To deploy to an EVM testnet without rewriting application code:

1. Configure `.env.local` with your testnet RPC and funded deployer private key:
   ```bash
   SEPOLIA_RPC_URL=https://rpc.sepolia.org
   PRIVATE_KEY=your_testnet_private_key_without_0x
   ```
2. Run the automated deployment script:
   ```bash
   npm run blockchain:deploy:sepolia
   ```
   *(Or for other networks: `npx hardhat run scripts/deploy.ts --network polygonAmoy`)*
3. Update frontend `.env.local` with the deployed contract address and chain parameters:
   ```bash
   NEXT_PUBLIC_CONTRACT_ADDRESS=0x...deployed_address...
   NEXT_PUBLIC_CHAIN_ID=11155111
   NEXT_PUBLIC_CHAIN_NAME="Ethereum Sepolia"
   NEXT_PUBLIC_RPC_URL=https://rpc.sepolia.org
   NEXT_PUBLIC_EXPLORER_URL=https://sepolia.etherscan.io
   ```
4. Build and run the production application:
   ```bash
   npm run build
   npm run start
   ```

---

## 10. Step-by-Step Complete Workflow Walkthrough

### 1. Connect MetaMask to Hardhat Localhost
* **Network Name**: Hardhat Localhost
* **RPC URL**: `http://127.0.0.1:8545`
* **Chain ID**: `31337`
* **Currency Symbol**: `ETH`

Import the first 3 private keys displayed in your `npm run blockchain:node` terminal:
* **Account 0 (Deployer / Admin)**: Has `DEFAULT_ADMIN_ROLE`, `OFFICER_ROLE`, and `AUDITOR_ROLE`.
* **Account 1 (Officer)**: Automatically granted `OFFICER_ROLE`.
* **Account 2 (Custodian)**: Automatically granted `CUSTODIAN_ROLE`.

---

### 2. Evidence Registration (Officer)
1. Connect with **Account 0** or **Account 1** (`OFFICER_ROLE`).
2. Navigate to **Register Item** (`/register`).
3. Fill out Case Number, Evidence Category, Location, and Officer Name.
4. Enter an encryption passphrase or click **Generate Session Dev Key**.
5. Select the initial evidence photograph.
6. Click **Commit Evidence to Blockchain Ledger**.
7. The app:
   - Computes the SHA-256 digest of the image.
   - Encrypts sensitive metadata client-side using AES-256.
   - Uploads media and encrypted JSON to IPFS.
   - Prompts MetaMask to sign `registerEvidence()`.
   - Displays real-time transaction confirmation.

---

### 3. Custody Handover Request (Custodian)
1. Switch MetaMask wallet to **Account 2** (`CUSTODIAN_ROLE`).
2. Navigate to **Transfer** (`/transfer`).
3. Enter the Evidence ID (e.g. `ITEM-5075`) and click **Submit Request**.
4. The smart contract transitions the evidence state to `TransferRequested`.

---

### 4. Authorize Handover (Investigating Officer)
1. Switch back to **Account 0** or **Account 1** (`OFFICER_ROLE`).
2. Navigate to **Transfer** -> **Pending Authorizations**.
3. Review the incoming request from Account 2.
4. Click **Approve Transfer**.
5. The state machine transitions to `TransferApproved`.

---

### 5. Confirm Handover & Photo Proof (Receiving Custodian)
1. Switch MetaMask back to **Account 2** (`CUSTODIAN_ROLE`).
2. Navigate to **Receive & Condition** (`/receive`).
3. Select the approved evidence item.
4. Capture or upload a physical condition photograph showing tamper seals.
5. The photo is pinned to IPFS, generating a new Content Identifier (CID).
6. Enter inspection remarks (e.g., "Package seal intact").
7. Click **Confirm Custody Receipt & Commit Proof to Ledger**.
8. The ledger updates the active custodian to Account 2 and appends the new custody record.

---

### 6. Judicial Audit & Integrity Verification (Court / Auditor)
1. Navigate to **Audit & Verify** (`/audit`) or **Evidence Details** (`/evidence/[id]`).
2. Inspect the **Verified Forensic Lifecycle Timeline**:
   - Initial intake event with timestamp, officer address, and intake CID.
   - Subsequent handover events with custodian address and proof-of-condition photo.
   - Side-by-side photo comparison of initial intake vs. latest physical condition.
3. Click **Execute Integrity Audit** in the **Forensic Integrity Verification Engine**:
   - Retrieves the bitstream from decentralized IPFS storage.
   - Recomputes the SHA-256 cryptographic digest.
   - Compares the digest against the immutable blockchain ledger.
   - Displays green `✓ INTEGRITY VERIFIED` or red `⚠ INTEGRITY CHECK FAILED`.
4. Optionally, select any candidate file from disk in the **Offline Evidence File Audit** tool to verify whether it matches the on-chain hash.

---

## 11. Troubleshooting

* **MetaMask "Nonce too high" or transaction stuck**:
  - When restarting the local node (`npm run blockchain:node`), account nonces reset.
  - In MetaMask: `Settings` &rarr; `Advanced` &rarr; `Clear activity and nonce data`.
* **"Wrong Network" notification in Navbar**:
  - Click the **Switch to Hardhat Localhost** button in the top navigation bar.
* **IPFS gateway image loading timeout**:
  - The local development environment uses the internal IPFS cache (`/api/ipfs/[cid]`) which resolves instantly without internet connectivity.
