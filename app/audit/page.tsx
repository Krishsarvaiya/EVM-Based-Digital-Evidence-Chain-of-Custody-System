"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { getContract } from "../../lib/blockchain/client";
import { CustodyRecord, CustodyStatus, EvidenceOnChain } from "../../lib/types";
import { fetchIPFSJSON, getIPFSGatewayUrl } from "../../lib/ipfs/client";
import { EvidenceTimeline } from "../../components/timeline/EvidenceTimeline";
import { IntegrityChecker } from "../../components/evidence/IntegrityChecker";
import {
  Search,
  ShieldCheck,
  FileCheck,
  Clock,
  User,
  Hash,
  ExternalLink,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

export default function AuditorPortalPage() {
  const [evidenceIdInput, setEvidenceIdInput] = useState<string>("");
  const [activeEvidenceId, setActiveEvidenceId] = useState<string>("");
  const [allEvidenceIds, setAllEvidenceIds] = useState<string[]>([]);
  const [evidence, setEvidence] = useState<EvidenceOnChain | null>(null);
  const [history, setHistory] = useState<CustodyRecord[]>([]);
  const [rawMetadata, setRawMetadata] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadAllIds() {
      try {
        const contract = await getContract(false);
        const ids = await contract.getAllEvidenceIds();
        setAllEvidenceIds(ids);
        if (ids.length > 0 && !activeEvidenceId) {
          setActiveEvidenceId(ids[0]);
          loadEvidence(ids[0]);
        }
      } catch (e) {}
    }
    loadAllIds();
  }, []);

  const loadEvidence = async (id: string) => {
    if (!id.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const contract = await getContract(false);
      const data = await contract.getEvidence(id.trim());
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

      const histData = await contract.getCustodyHistory(id.trim());
      const formattedHistory: CustodyRecord[] = histData.map((h: any) => ({
        custodian: h.custodian,
        ipfsHash: h.ipfsHash,
        timestamp: Number(h.timestamp),
        statusNote: h.statusNote,
      }));
      setHistory(formattedHistory);

      try {
        const meta = await fetchIPFSJSON(onChain.encryptedMetadataHash);
        setRawMetadata(meta);
      } catch (mErr) {
        console.warn("Could not fetch metadata:", mErr);
      }
    } catch (err: any) {
      console.error("Auditor lookup failed:", err);
      setError("Evidence ID not found on smart contract.");
      setEvidence(null);
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (evidenceIdInput.trim()) {
      setActiveEvidenceId(evidenceIdInput.trim());
      loadEvidence(evidenceIdInput.trim());
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            Judicial & Forensic Audit Portal
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Independent audit station: Query ledger state, verify cryptographic multihashes, and inspect unbroken chain of custody.
          </p>
        </div>

        <span className="px-3 py-1 rounded-full bg-amber-950/70 border border-amber-800/60 text-amber-300 text-xs font-mono">
          Court Official / Auditor Mode
        </span>
      </div>

      {/* Search Bar & Fast Select */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Enter exact Evidence ID (e.g. ITEM-5075)..."
              value={evidenceIdInput}
              onChange={(e) => setEvidenceIdInput(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-500"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm flex items-center gap-1.5"
          >
            <Search className="h-4 w-4" />
            Audit Item
          </button>
        </form>

        {allEvidenceIds.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-slate-500 font-mono text-[11px]">Recent Evidence IDs:</span>
            {allEvidenceIds.slice(0, 6).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setEvidenceIdInput(id);
                  setActiveEvidenceId(id);
                  loadEvidence(id);
                }}
                className={`px-2 py-0.5 rounded font-mono text-[11px] border transition-colors ${
                  activeEvidenceId === id
                    ? "bg-amber-950 text-amber-300 border-amber-700"
                    : "bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700"
                }`}
              >
                {id}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="p-12 text-center text-slate-400 text-xs flex flex-col items-center gap-3">
          <RefreshCw className="h-6 w-6 animate-spin text-amber-400" />
          <span>Executing forensic blockchain query...</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Audit Output */}
      {evidence && !loading && (
        <div className="space-y-8 animate-in fade-in">
          {/* Integrity Engine */}
          <IntegrityChecker
            evidenceId={evidence.evidenceId}
            expectedMetadataCid={evidence.encryptedMetadataHash}
            expectedImageCid={history[0]?.ipfsHash}
            expectedImageHash={rawMetadata?.initialImageHash}
          />

          {/* Forensic Audit Lifecycle Timeline */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-400" />
                Verified Forensic Lifecycle
              </h3>
              <Link
                href={`/evidence/${encodeURIComponent(evidence.evidenceId)}`}
                className="text-xs text-blue-400 hover:underline flex items-center gap-1 font-mono"
              >
                View Full Item Details
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            <EvidenceTimeline
              evidence={evidence}
              history={history}
              caseNumber={rawMetadata?.caseNumber}
              initialImageCid={rawMetadata?.initialImageCid}
            />
          </div>
        </div>
      )}
    </div>
  );
}
