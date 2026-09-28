"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { getContract } from "../../lib/blockchain/client";
import { CustodyStatus, EvidenceOnChain } from "../../lib/types";
import { fetchIPFSJSON } from "../../lib/ipfs/client";
import {
  FileCheck,
  Search,
  Filter,
  ArrowRight,
  Shield,
  Clock,
  User,
  Hash,
  AlertCircle,
  PlusCircle,
  RefreshCw,
} from "lucide-react";

interface EvidenceListItem {
  evidence: EvidenceOnChain;
  caseNumber?: string;
  category?: string;
}

export default function EvidenceListPage() {
  const [items, setItems] = useState<EvidenceListItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [error, setError] = useState<string | null>(null);

  const loadEvidenceLedger = async () => {
    setLoading(true);
    setError(null);
    try {
      const contract = await getContract(false);
      const ids: string[] = await contract.getAllEvidenceIds();

      const loadedItems: EvidenceListItem[] = [];

      for (let i = ids.length - 1; i >= 0; i--) {
        const id = ids[i];
        const data = await contract.getEvidence(id);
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

        let caseNumber = "Unknown Case";
        try {
          const metaJson = await fetchIPFSJSON(onChain.encryptedMetadataHash);
          if (metaJson?.caseNumber) {
            caseNumber = metaJson.caseNumber;
          }
        } catch (e) {
          // If metadata fetch fails or offline
        }

        loadedItems.push({
          evidence: onChain,
          caseNumber,
        });
      }

      setItems(loadedItems);
    } catch (err: any) {
      console.error("Error loading evidence items:", err);
      setError(
        "Could not connect to the smart contract. Ensure your local blockchain node is running."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvidenceLedger();
  }, []);

  const filteredItems = items.filter((item) => {
    const q = searchQuery.toLowerCase().trim();
    const matchId = item.evidence.evidenceId.toLowerCase().includes(q);
    const matchCase = (item.caseNumber || "").toLowerCase().includes(q);
    const matchesSearch = matchId || matchCase;

    if (!matchesSearch) return false;

    if (statusFilter === "ALL") return true;
    if (statusFilter === "CHECKED_IN") return item.evidence.status === CustodyStatus.CheckedIn;
    if (statusFilter === "TRANSFER_REQUESTED")
      return item.evidence.status === CustodyStatus.TransferRequested;
    if (statusFilter === "TRANSFER_APPROVED")
      return item.evidence.status === CustodyStatus.TransferApproved;

    return true;
  });

  const truncateAddress = (addr: string) => {
    if (!addr) return "N/A";
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
  };

  const getStatusBadge = (status: CustodyStatus) => {
    switch (status) {
      case CustodyStatus.CheckedIn:
        return (
          <span className="px-2.5 py-1 text-[11px] font-mono font-medium rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-800/60">
            Checked In
          </span>
        );
      case CustodyStatus.TransferRequested:
        return (
          <span className="px-2.5 py-1 text-[11px] font-mono font-medium rounded-full bg-amber-950/80 text-amber-300 border border-amber-800/60 animate-pulse">
            Transfer Requested
          </span>
        );
      case CustodyStatus.TransferApproved:
        return (
          <span className="px-2.5 py-1 text-[11px] font-mono font-medium rounded-full bg-indigo-950/80 text-indigo-300 border border-indigo-800/60">
            Transfer Approved
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-blue-400" />
            Forensic Evidence Registry
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Complete list of active and archived evidence items recorded on the EVM chain of custody ledger.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadEvidenceLedger}
            disabled={loading}
            className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <Link
            href="/register"
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <PlusCircle className="h-4 w-4" />
            Register Item
          </Link>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3 p-3 rounded-xl border border-slate-800 bg-slate-900/60">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search by Evidence ID (e.g. ITEM-5075) or Case #..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="h-4 w-4 text-slate-500 hidden sm:block" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors font-mono"
          >
            <option value="ALL">All Statuses</option>
            <option value="CHECKED_IN">Checked In</option>
            <option value="TRANSFER_REQUESTED">Transfer Requested</option>
            <option value="TRANSFER_APPROVED">Transfer Approved</option>
          </select>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Evidence Table */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 text-xs flex flex-col items-center gap-3">
          <RefreshCw className="h-6 w-6 animate-spin text-blue-400" />
          <span>Synchronizing evidence ledger with EVM state...</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-slate-800 bg-slate-900/40 space-y-3">
          <FileCheck className="h-8 w-8 text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-300">No Evidence Records Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchQuery || statusFilter !== "ALL"
              ? "No items match your active search query or status filter."
              : "No forensic items have been registered on this blockchain yet."}
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors mt-2"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Register First Item
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Evidence ID</th>
                  <th className="py-3 px-4">Case #</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Current Custodian</th>
                  <th className="py-3 px-4">Assigned IO</th>
                  <th className="py-3 px-4">Handovers</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {filteredItems.map((item) => {
                  const e = item.evidence;
                  return (
                    <tr
                      key={e.evidenceId}
                      className="hover:bg-slate-800/40 transition-colors group"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-400">
                        {e.evidenceId}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {item.caseNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        {getStatusBadge(e.status)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {truncateAddress(e.currentCustodian)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-400">
                        {truncateAddress(e.assignedIO)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {e.recordCount} {e.recordCount === 1 ? "record" : "records"}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link
                          href={`/evidence/${encodeURIComponent(e.evidenceId)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
                        >
                          <span>Inspect</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
