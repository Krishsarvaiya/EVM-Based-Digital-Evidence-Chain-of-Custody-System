"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "../../components/wallet/WalletContext";
import { getContract, parseBlockchainError } from "../../lib/blockchain/client";
import { encryptMetadata, computeSHA256 } from "../../lib/encryption/crypto";
import { uploadFileToIPFS, uploadJSONToIPFS } from "../../lib/ipfs/client";
import { TransactionModal } from "../../components/TransactionModal";
import { TxStatus, SensitiveDetails } from "../../lib/types";
import {
  Shield,
  Upload,
  Camera,
  Lock,
  FileCheck,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Info,
} from "lucide-react";

export default function RegisterEvidencePage() {
  const router = useRouter();
  const { isConnected, roles, address, connectWallet } = useWallet();

  const [evidenceId, setEvidenceId] = useState<string>(
    `ITEM-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [caseNumber, setCaseNumber] = useState<string>(
    `CASE-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`
  );
  const [evidenceCategory, setEvidenceCategory] = useState<string>("Physical Artifact");
  const [description, setDescription] = useState<string>("");
  const [incidentLocation, setIncidentLocation] = useState<string>("");
  const [collectingOfficerName, setCollectingOfficerName] = useState<string>("");
  const [badgeNumber, setBadgeNumber] = useState<string>("");
  const [tamperSealNumber] = useState<string>(
    `SEAL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
  );
  const [caseNotes, setCaseNotes] = useState<string>("");
  const [encryptionPassphrase, setEncryptionPassphrase] = useState<string>("");

  const handleGenerateDevKey = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#$*";
    let key = "DevKey-";
    for (let i = 0; i < 18; i++) {
      key += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setEncryptionPassphrase(key);
  };

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  const [txStatus, setTxStatus] = useState<TxStatus>({
    step: "idle",
    message: "",
  });

  const handleGenerateId = () => {
    setEvidenceId(`ITEM-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setFilePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isConnected) {
      alert("Please connect your authorized officer wallet first.");
      return;
    }

    if (!selectedFile) {
      alert("Initial evidence photograph/media file is required.");
      return;
    }

    if (!description.trim() || !incidentLocation.trim()) {
      alert("Please complete all required forensic fields.");
      return;
    }

    if (!encryptionPassphrase || encryptionPassphrase.trim().length < 8) {
      alert("A client encryption passphrase of at least 8 characters is required to protect confidential metadata.");
      return;
    }

    try {
      setTxStatus({
        step: "preparing",
        message: "Encrypting metadata client-side and uploading to IPFS...",
      });

      // 1. Compute SHA-256 multihash of the raw file for cryptographic integrity audit
      const fileBuffer = await selectedFile.arrayBuffer();
      const initialImageHash = await computeSHA256(fileBuffer);

      // 2. Upload initial evidence media to IPFS
      const mediaUploadRes = await uploadFileToIPFS(selectedFile, selectedFile.name);
      const initialImageCid = mediaUploadRes.cid;

      // 3. Encrypt sensitive metadata fields client-side using AES-256
      const sensitiveDetails: SensitiveDetails = {
        description,
        incidentLocation,
        collectingOfficerName: collectingOfficerName || "Investigating Officer",
        badgeNumber: badgeNumber || "IO-001",
        caseNotes,
        collectionTimestamp: new Date().toISOString(),
        tamperSealNumber,
        evidenceCategory,
      };

      const ciphertext = encryptMetadata(sensitiveDetails, encryptionPassphrase);

      // 4. Construct EncryptedEvidenceMetadata JSON schema matching PRD 3.3
      const metadataPayload = {
        evidenceId,
        caseNumber,
        encryptedDetails: ciphertext,
        initialImageCid,
        initialImageHash,
        timestamp: Math.floor(Date.now() / 1000),
      };

      // 5. Upload encrypted metadata JSON to IPFS
      const metaUploadRes = await uploadJSONToIPFS(
        metadataPayload,
        `${evidenceId}-metadata.json`
      );
      const encryptedMetadataHash = metaUploadRes.cid;

      // 6. Connect to Smart Contract and invoke registerEvidence
      setTxStatus({
        step: "waiting_wallet",
        message: "Please sign the evidence registration transaction in your wallet...",
      });

      const contract = await getContract(true);
      const tx = await contract.registerEvidence(
        evidenceId,
        encryptedMetadataHash,
        initialImageCid
      );

      setTxStatus({
        step: "confirming",
        message: "Mining on-chain transaction block...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: "Evidence successfully locked on EVM ledger!",
        txHash: receipt.hash,
      });
    } catch (err: any) {
      console.error("Evidence registration error:", err);
      const errorMsg = parseBlockchainError(err);
      setTxStatus({
        step: "error",
        message: "Registration failed",
        error: errorMsg,
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-400" />
            Forensic Evidence Intake & Registration
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Officer workflow: Encrypt metadata client-side, pin media to IPFS, and lock the intake state on-chain.
          </p>
        </div>

        {!roles.isOfficer && !roles.isAdmin && isConnected && (
          <div className="px-3 py-1.5 rounded-lg bg-amber-950/60 border border-amber-800/60 text-amber-300 text-xs flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            <span>Connected wallet does not have OFFICER_ROLE</span>
          </div>
        )}
      </div>

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Core Identifiers Box */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            1. Evidence Ledger Identifiers
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Unique Evidence ID *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={evidenceId}
                  onChange={(e) => setEvidenceId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono font-bold text-blue-400 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={handleGenerateId}
                  title="Generate new ID"
                  className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-mono transition-colors"
                >
                  Gen
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Official Case Number *
              </label>
              <input
                type="text"
                required
                value={caseNumber}
                onChange={(e) => setCaseNumber(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Tamper Seal Identifier
              </label>
              <input
                type="text"
                disabled
                value={tamperSealNumber}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Media Intake Box */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Camera className="h-4 w-4 text-blue-400" />
            2. Initial Physical Evidence Media *
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
            <div>
              <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                Upload the unedited intake photograph of the recovered evidence showing packaging, barcode seals, and physical state. A SHA-256 digest is calculated client-side for tamper audits.
              </p>

              <label className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-sm">
                <Upload className="h-4 w-4" />
                Select Evidence Photograph
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="h-44 rounded-lg border border-dashed border-slate-700 bg-slate-950 flex items-center justify-center overflow-hidden">
              {filePreview ? (
                <img
                  src={filePreview}
                  alt="Evidence Preview"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <div className="text-center text-slate-500 text-xs space-y-1">
                  <Camera className="h-6 w-6 mx-auto opacity-50" />
                  <span>No intake photograph selected</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sensitive Metadata (AES-256 Protected) */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-purple-400" />
              3. Sensitive Forensic Metadata (Client-Side AES-256 Encrypted)
            </h3>
            <span className="text-[10px] font-mono uppercase bg-purple-950/80 text-purple-300 border border-purple-800/60 px-2 py-0.5 rounded">
              AES-256 Protected
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Evidence Category *
              </label>
              <select
                value={evidenceCategory}
                onChange={(e) => setEvidenceCategory(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="Physical Artifact">Physical Artifact</option>
                <option value="Digital Storage / Mobile Device">Digital Storage / Mobile Device</option>
                <option value="Forensic Biological Sample">Forensic Biological Sample</option>
                <option value="Documentary Evidence">Documentary Evidence</option>
                <option value="Ballistics / Weaponry">Ballistics / Weaponry</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Incident / Collection Location *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 142 Elm St, Suite 4B, Sector 7"
                value={incidentLocation}
                onChange={(e) => setIncidentLocation(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Collecting Officer Name
              </label>
              <input
                type="text"
                placeholder="Detective J. Vance"
                value={collectingOfficerName}
                onChange={(e) => setCollectingOfficerName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Badge / Identification Number
              </label>
              <input
                type="text"
                placeholder="BADGE-8849"
                value={badgeNumber}
                onChange={(e) => setBadgeNumber(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Item Description *
              </label>
              <textarea
                required
                rows={2}
                placeholder="Detailed description of item, model number, visible serial numbers, brand, and condition..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Confidential Case Notes & Handling Directives
              </label>
              <textarea
                rows={2}
                placeholder="Chain of custody precautions, freezer storage requirements, forensic lab lab tests needed..."
                value={caseNotes}
                onChange={(e) => setCaseNotes(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-2 p-3.5 rounded-lg bg-amber-950/30 border border-amber-800/60 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Item AES-256 Symmetric Passphrase (Development / MVP Mode) *</span>
                </label>
                <button
                  type="button"
                  onClick={handleGenerateDevKey}
                  className="text-[11px] font-mono text-amber-300 hover:text-white px-2 py-0.5 rounded bg-amber-900/50 border border-amber-700/60 transition-colors"
                >
                  Generate Session Dev Key
                </button>
              </div>
              <input
                type="password"
                required
                placeholder="Enter minimum 8-character secret passphrase..."
                value={encryptionPassphrase}
                onChange={(e) => setEncryptionPassphrase(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-500"
              />
              <div className="text-[11px] text-amber-400/90 leading-relaxed">
                <strong>⚠️ Development Mode Only:</strong> This prototype uses client-side symmetric AES-256 encryption. The passphrase is never stored on-chain or on IPFS. <em>Production Architecture requires Asymmetric Envelope Encryption (ECIES / RSA-OAEP) targeting the verified public keys of authorized court/lab recipients, or an Enterprise Hardware Security Module (HSM/KMS).</em>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end gap-4 pt-2">
          <button
            type="submit"
            disabled={txStatus.step !== "idle" && txStatus.step !== "error"}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-xs rounded-lg transition-colors shadow-md flex items-center gap-2"
          >
            <Shield className="h-4 w-4" />
            Commit Evidence to Blockchain Ledger
          </button>
        </div>
      </form>

      {/* Transaction Modal */}
      <TransactionModal
        status={txStatus}
        title="Register Forensic Evidence Item"
        onClose={() => setTxStatus({ step: "idle", message: "" })}
        onSuccessAction={() =>
          router.push(`/evidence/${encodeURIComponent(evidenceId)}`)
        }
        successActionLabel="View Evidence Record"
      />
    </div>
  );
}
