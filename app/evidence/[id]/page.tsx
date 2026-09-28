"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getContract } from "../../../lib/blockchain/client";
import { CustodyRecord, CustodyStatus, EvidenceOnChain, SensitiveDetails } from "../../../lib/types";
import { fetchIPFSJSON, getIPFSGatewayUrl } from "../../../lib/ipfs/client";
import { decryptMetadata } from "../../../lib/encryption/crypto";
import { EvidenceTimeline } from "../../../components/timeline/EvidenceTimeline";
import { IntegrityChecker } from "../../../components/evidence/IntegrityChecker";
import {
  FileCheck,
  Shield,
  Clock,
  User,
  Hash,
  ExternalLink,
  Lock,
  Unlock,
  Key,
  ArrowRightLeft,
  ChevronLeft,
  AlertCircle,
  RefreshCw,
  Eye,
  Camera,
} from "lucide-react";

export default function EvidenceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const rawId = params?.id as string;
  const evidenceId = decodeURIComponent(rawId || "");

  const [evidence, setEvidence] = useState<EvidenceOnChain | null>(null);
  const [history, setHistory] = useState<CustodyRecord[]>([]);
  const [rawMetadata, setRawMetadata] = useState<any>(null);
  const [decryptedDetails, setDecryptedDetails] = useState<SensitiveDetails | null>(null);
  const [decryptionKey, setDecryptionKey] = useState<string>("");
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvidenceData = async () => {
    if (!evidenceId) return;
    setLoading(true);
    setError(null);
    try {
      const contract = await getContract(false);
      const data = await contract.getEvidence(evidenceId);
      const onChain: EvidenceOnChain = {
        evidenceId: data.evidenceId,
        encryptedMetadataHash: data.encryptedMetadataHash,
        currentCustodian: data.currentCustodian,
        assignedIO: data.assignedIO,
        status: Number(data.status),
        pendingCustodian: data.pendingCustodian,
        recordCount: Number(data.recordCount),
        createdAt: Number(data.createdAt),
      };
      setEvidence(onChain);

      // Load Custody History
      const histData = await contract.getCustodyHistory(evidenceId);
      const formattedHistory: CustodyRecord[] = histData.map((h: any) => ({
        custodian: h.custodian,
        ipfsHash: h.ipfsHash,
        timestamp: Number(h.timestamp),
        statusNote: h.statusNote,
      }));
      setHistory(formattedHistory);

      // Fetch IPFS Metadata
      try {
        const meta = await fetchIPFSJSON(onChain.encryptedMetadataHash);
        setRawMetadata(meta);
      } catch (ipfsErr) {
        console.warn("Could not fetch IPFS metadata JSON:", ipfsErr);
      }
    } catch (err: any) {
      console.error("Error loading evidence details:", err);
      setError("Evidence item not found on blockchain or contract connection failed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvidenceData();
  }, [evidenceId]);

  const handleManualDecrypt = () => {
    setDecryptError(null);
    if (!rawMetadata?.encryptedDetails) {
      setDecryptError("No encrypted metadata found in IPFS document.");
      return;
    }
    try {
      const dec = decryptMetadata(rawMetadata.encryptedDetails, decryptionKey);
      setDecryptedDetails(dec);
    } catch (err: any) {
      setDecryptError(err.message || "Decryption failed. Invalid secret passphrase.");
    }
  };

  const formatDate = (timestampSeconds?: number) => {
    if (!timestampSeconds) return "N/A";
    return new Date(timestampSeconds * 1000).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const getStatusBadge = (status: CustodyStatus) => {
    switch (status) {
      case CustodyStatus.CheckedIn:
        return (
          <span className="px-3 py-1 text-xs font-mono font-medium rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-800/60">
            Checked In (Secure)
          </span>
        );
      case CustodyStatus.TransferRequested:
        return (
          <span className="px-3 py-1 text-xs font-mono font-medium rounded-full bg-amber-950/80 text-amber-300 border border-amber-800/60 animate-pulse">
            Transfer Requested
          </span>
        );
      case CustodyStatus.TransferApproved:
        return (
          <span className="px-3 py-1 text-xs font-mono font-medium rounded-full bg-indigo-950/80 text-indigo-300 border border-indigo-800/60">
            Transfer Approved (Awaiting Receipt)
          </span>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="p-16 text-center text-slate-400 text-xs flex flex-col items-center gap-3">
        <RefreshCw className="h-6 w-6 animate-spin text-blue-400" />
        <span>Querying EVM smart contract and IPFS content identifiers...</span>
      </div>
    );
  }

  if (error || !evidence) {
    return (
      <div className="p-12 text-center rounded-xl border border-slate-800 bg-slate-900 space-y-4">
        <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
        <h3 className="text-sm font-semibold text-slate-200">Evidence Record Not Found</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          {error || "The requested Evidence ID does not exist on the smart contract registry."}
        </p>
        <Link
          href="/evidence"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Evidence Registry
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Navigation and Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/evidence"
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-mono text-white">{evidence.evidenceId}</h1>
              {getStatusBadge(evidence.status)}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Case Reference:{" "}
              <span className="text-slate-200 font-mono font-semibold">
                {rawMetadata?.caseNumber || "Unassigned"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/transfer?id=${encodeURIComponent(evidence.evidenceId)}`}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-colors"
          >
            <ArrowRightLeft className="h-3.5 w-3.5 text-blue-400" />
            Transfer Custody
          </Link>

          {evidence.status === CustodyStatus.TransferApproved && (
            <Link
              href={`/receive?id=${encodeURIComponent(evidence.evidenceId)}`}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <Camera className="h-3.5 w-3.5" />
              Confirm Receipt & Proof
            </Link>
          )}
        </div>
      </div>

      {/* Primary Evidence Overview Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* On-Chain Facts & Custodian State */}
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Shield className="h-4 w-4 text-blue-400" />
              Immutable Ledger Attributes
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              Registered: {formatDate(evidence.createdAt)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80">
              <span className="text-[10px] uppercase font-mono text-slate-500 block mb-1">
                Current Custodian
              </span>
              <span className="font-mono text-xs text-emerald-400 break-all flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                {evidence.currentCustodian}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80">
              <span className="text-[10px] uppercase font-mono text-slate-500 block mb-1">
                Assigned Investigating Officer
              </span>
              <span className="font-mono text-xs text-blue-400 break-all flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                {evidence.assignedIO}
              </span>
            </div>

            {evidence.pendingCustodian !== "0x0000000000000000000000000000000000000000" && (
              <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-800/50 sm:col-span-2">
                <span className="text-[10px] uppercase font-mono text-amber-400 block mb-1">
                  Pending Custodian (Awaiting Handover)
                </span>
                <span className="font-mono text-xs text-amber-300 break-all">
                  {evidence.pendingCustodian}
                </span>
              </div>
            )}

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 sm:col-span-2">
              <span className="text-[10px] uppercase font-mono text-slate-500 block mb-1">
                On-Chain Encrypted Metadata CID
              </span>
              <a
                href={getIPFSGatewayUrl(evidence.encryptedMetadataHash)}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-xs text-blue-400 hover:text-blue-300 break-all flex items-center gap-1.5"
              >
                <Hash className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                {evidence.encryptedMetadataHash}
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
          </div>

          {/* Client-Side AES-256 Metadata Decryption Block */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-2">
                {decryptedDetails ? (
                  <Unlock className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Lock className="h-4 w-4 text-amber-400" />
                )}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Client-Side AES-256 Encrypted Metadata
                  </h4>
                  <span className="text-[10px] text-slate-500 font-mono block">
                    Zero plaintext stored on EVM or IPFS
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {decryptedDetails ? (
                  <button
                    onClick={() => {
                      setDecryptedDetails(null);
                      setDecryptionKey("");
                    }}
                    className="px-3 py-1 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors"
                  >
                    Lock Metadata
                  </button>
                ) : (
                  <>
                    <input
                      type="password"
                      placeholder="Enter Passphrase..."
                      value={decryptionKey}
                      onChange={(e) => setDecryptionKey(e.target.value)}
                      className="px-2.5 py-1 text-xs bg-slate-900 border border-slate-700 rounded text-slate-200 font-mono focus:outline-none focus:border-amber-500"
                    />
                    <button
                      onClick={handleManualDecrypt}
                      className="px-3 py-1 text-xs font-medium text-white bg-amber-600 hover:bg-amber-500 rounded transition-colors shadow-sm"
                    >
                      Decrypt
                    </button>
                  </>
                )}
              </div>
            </div>

            {decryptError && (
              <div className="p-2.5 rounded bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs">
                {decryptError}
              </div>
            )}

            {decryptedDetails ? (
              <div className="space-y-4">
                <div className="p-2.5 rounded bg-emerald-950/30 border border-emerald-800/50 text-[11px] text-emerald-300 font-mono">
                  ✓ Metadata decrypted in client memory. Plaintext is never broadcast over the network.
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">
                      Item Description
                    </span>
                    <p className="text-slate-200 mt-0.5">{decryptedDetails.description}</p>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">
                      Category
                    </span>
                    <p className="text-slate-200 mt-0.5">{decryptedDetails.evidenceCategory}</p>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">
                      Incident / Recovery Location
                    </span>
                    <p className="text-slate-200 mt-0.5">{decryptedDetails.incidentLocation}</p>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">
                      Tamper Evident Seal #
                    </span>
                    <p className="font-mono text-slate-200 mt-0.5">
                      {decryptedDetails.tamperSealNumber}
                    </p>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">
                      Collecting Officer Name & Badge
                    </span>
                    <p className="text-slate-200 mt-0.5">
                      {decryptedDetails.collectingOfficerName} (Badge: {decryptedDetails.badgeNumber})
                    </p>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">
                      Collection Timestamp
                    </span>
                    <p className="text-slate-200 mt-0.5">
                      {decryptedDetails.collectionTimestamp || "N/A"}
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">
                      Forensic Case Notes
                    </span>
                    <p className="text-slate-300 mt-0.5 italic bg-slate-900 p-2 rounded border border-slate-800">
                      "{decryptedDetails.caseNotes}"
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-slate-900/60 border border-slate-800 text-xs text-slate-400 space-y-2">
                <div className="flex items-center gap-2 text-amber-300 font-semibold text-xs">
                  <Lock className="h-4 w-4 text-amber-400" />
                  <span>Confidential Case Information Locked</span>
                </div>
                <p className="leading-relaxed">
                  Confidential evidence details (incident location, officer identity, and case notes) are encrypted client-side using AES-256 before pinning to IPFS. Enter the symmetric passphrase assigned to this case to decrypt.
                </p>
                <div className="font-mono text-[11px] text-slate-500 break-all p-2 bg-slate-950 rounded border border-slate-800/80">
                  Ciphertext Block: {rawMetadata?.encryptedDetails ? `${rawMetadata.encryptedDetails.substring(0, 100)}...` : "Loading IPFS ciphertext..."}
                </div>
                <div className="text-[10px] text-slate-500 italic">
                  Note: In an enterprise production deployment, symmetric payload keys are enveloped with the public keys of authorized court officials (ECIES) or secured in an HSM.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Initial Media Snapshot Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4 shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Camera className="h-4 w-4 text-blue-400" />
                Initial Intake Media
              </h3>
            </div>

            <div className="w-full h-56 rounded-lg bg-black overflow-hidden flex items-center justify-center border border-slate-800">
              {history.length > 0 ? (
                <img
                  src={getIPFSGatewayUrl(history[0].ipfsHash)}
                  alt="Initial Evidence Intake"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-500">No media preview available</span>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-mono text-slate-500 block">
                Initial Media IPFS CID
              </span>
              <a
                href={history.length > 0 ? getIPFSGatewayUrl(history[0].ipfsHash) : "#"}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-xs text-blue-400 hover:text-blue-300 break-all flex items-center gap-1"
              >
                {history.length > 0 ? history[0].ipfsHash : "N/A"}
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 text-[11px] font-mono text-slate-400">
            Total Custody Handover Records:{" "}
            <span className="text-emerald-400 font-bold">{history.length}</span>
          </div>
        </div>
      </div>

      {/* Forensic Cryptographic Integrity Verification Engine */}
      <IntegrityChecker
        evidenceId={evidence.evidenceId}
        expectedMetadataCid={evidence.encryptedMetadataHash}
        expectedImageCid={history[0]?.ipfsHash}
        expectedImageHash={rawMetadata?.initialImageHash}
      />

      {/* Visual Forensic Timeline & Handover Progression */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Clock className="h-4 w-4 text-blue-400" />
          Forensic Custody Lifecycle Timeline
        </h3>

        <EvidenceTimeline
          evidence={evidence}
          history={history}
          caseNumber={rawMetadata?.caseNumber}
          initialImageCid={rawMetadata?.initialImageCid}
        />
      </div>
    </div>
  );
}
