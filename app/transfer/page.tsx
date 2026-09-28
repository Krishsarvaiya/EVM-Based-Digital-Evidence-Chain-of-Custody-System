"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useWallet } from "../../components/wallet/WalletContext";
import { getContract, parseBlockchainError } from "../../lib/blockchain/client";
import { CustodyStatus, EvidenceOnChain, TxStatus } from "../../lib/types";
import { fetchIPFSJSON } from "../../lib/ipfs/client";
import { TransactionModal } from "../../components/TransactionModal";
import {
  ArrowRightLeft,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Shield,
  FileCheck,
  AlertCircle,
  RefreshCw,
  Search,
} from "lucide-react";

interface PendingTransferItem {
  evidence: EvidenceOnChain;
  caseNumber?: string;
}

function TransferContent() {
  const searchParams = useSearchParams();
  const prefillId = searchParams.get("id") || "";

  const { isConnected, roles, address } = useWallet();

  const [activeTab, setActiveTab] = useState<"REQUEST" | "PENDING">("REQUEST");
  const [targetEvidenceId, setTargetEvidenceId] = useState<string>(prefillId);
  const [pendingItems, setPendingItems] = useState<PendingTransferItem[]>([]);
  const [loadingPending, setLoadingPending] = useState<boolean>(false);

  const [txStatus, setTxStatus] = useState<TxStatus>({
    step: "idle",
    message: "",
  });

  const loadPendingTransfers = async () => {
    setLoadingPending(true);
    try {
      const contract = await getContract(false);
      const ids: string[] = await contract.getAllEvidenceIds();
      const list: PendingTransferItem[] = [];

      for (const id of ids) {
        const data = await contract.getEvidence(id);
        const status = Number(data.status);

        if (status === CustodyStatus.TransferRequested) {
          const onChain: EvidenceOnChain = {
            evidenceId: data.evidenceId,
            encryptedMetadataHash: data.encryptedMetadataHash,
            currentCustodian: data.currentCustodian,
            assignedIO: data.assignedIO,
            status,
            pendingCustodian: data.pendingCustodian,
            recordCount: Number(data.recordCount),
            createdAt: Number(data.createdAt),
          };

          let caseNumber = "Unknown";
          try {
            const meta = await fetchIPFSJSON(onChain.encryptedMetadataHash);
            if (meta?.caseNumber) caseNumber = meta.caseNumber;
          } catch {}

          list.push({ evidence: onChain, caseNumber });
        }
      }

      setPendingItems(list);
    } catch (err) {
      console.error("Error loading pending transfers:", err);
    } finally {
      setLoadingPending(false);
    }
  };

  useEffect(() => {
    loadPendingTransfers();
  }, [isConnected]);

  // Custodian submits custody request
  const handleRequestTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConnected) {
      alert("Please connect your wallet first.");
      return;
    }
    if (!targetEvidenceId.trim()) {
      alert("Evidence ID is required.");
      return;
    }

    try {
      setTxStatus({
        step: "waiting_wallet",
        message: "Please sign custody transfer request in wallet...",
      });

      const contract = await getContract(true);
      const tx = await contract.requestCustodyTransfer(targetEvidenceId.trim());

      setTxStatus({
        step: "confirming",
        message: "Broadcasting transfer request to blockchain...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: `Custody transfer request for ${targetEvidenceId} submitted! Waiting for Investigating Officer approval.`,
        txHash: receipt.hash,
      });

      setTargetEvidenceId("");
      loadPendingTransfers();
    } catch (err: any) {
      console.error("Transfer request error:", err);
      setTxStatus({
        step: "error",
        message: "Request failed",
        error: parseBlockchainError(err),
      });
    }
  };

  // Officer approves transfer
  const handleApproveTransfer = async (id: string) => {
    try {
      setTxStatus({
        step: "waiting_wallet",
        message: `Please sign approval for evidence item ${id} in your wallet...`,
      });

      const contract = await getContract(true);
      const tx = await contract.approveTransfer(id);

      setTxStatus({
        step: "confirming",
        message: "Confirming approval on-chain...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: `Transfer for ${id} approved! The receiving custodian can now capture physical condition proof and confirm receipt.`,
        txHash: receipt.hash,
      });

      loadPendingTransfers();
    } catch (err: any) {
      console.error("Approve transfer error:", err);
      setTxStatus({
        step: "error",
        message: "Approval failed",
        error: parseBlockchainError(err),
      });
    }
  };

  // Officer or requester cancels/rejects transfer
  const handleCancelTransfer = async (id: string) => {
    try {
      setTxStatus({
        step: "waiting_wallet",
        message: `Cancelling transfer request for ${id}...`,
      });

      const contract = await getContract(true);
      const tx = await contract.cancelTransferRequest(id);

      setTxStatus({
        step: "confirming",
        message: "Confirming cancellation on-chain...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: `Transfer request for ${id} was cancelled.`,
        txHash: receipt.hash,
      });

      loadPendingTransfers();
    } catch (err: any) {
      console.error("Cancel transfer error:", err);
      setTxStatus({
        step: "error",
        message: "Cancellation failed",
        error: parseBlockchainError(err),
      });
    }
  };

  const truncateAddress = (addr: string) => {
    if (!addr) return "N/A";
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-blue-400" />
            Chain of Custody Handover Protocol
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Two-party cryptographic protocol: Custodian request → Investigating Officer authorization.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
          <button
            onClick={() => setActiveTab("REQUEST")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === "REQUEST"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Request Custody
          </button>
          <button
            onClick={() => {
              setActiveTab("PENDING");
              loadPendingTransfers();
            }}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1.5 ${
              activeTab === "PENDING"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <span>Pending Authorizations</span>
            {pendingItems.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-[10px] text-black font-bold">
                {pendingItems.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tab 1: Request Custody Handover */}
      {activeTab === "REQUEST" && (
        <div className="space-y-6">
          <form
            onSubmit={handleRequestTransfer}
            className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Submit Custody Transfer Request
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Receiving custodians (forensic analysts, laboratory intake specialists, or court bailiffs) must specify the registered Evidence ID. A formal request is logged on the smart contract for officer review.
            </p>

            <div className="space-y-3 pt-2">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1">
                  Target Evidence ID *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="e.g. ITEM-5075"
                    value={targetEvidenceId}
                    onChange={(e) => setTargetEvidenceId(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono font-bold text-blue-400 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={txStatus.step !== "idle" && txStatus.step !== "error"}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
                  >
                    <ArrowRightLeft className="h-4 w-4" />
                    Submit Request
                  </button>
                </div>
              </div>
            </div>

            {!roles.isCustodian && !roles.isAdmin && isConnected && (
              <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-800/60 text-amber-300 text-xs flex items-center gap-2 mt-4">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  Your connected wallet does not currently hold CUSTODIAN_ROLE on the smart contract. Contact an Admin to assign roles.
                </span>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Tab 2: Pending Transfer Authorizations */}
      {activeTab === "PENDING" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Active Handover Requests Awaiting Officer Approval
            </h3>
            <button
              onClick={loadPendingTransfers}
              disabled={loadingPending}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingPending ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {loadingPending ? (
            <div className="p-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
              <RefreshCw className="h-5 w-5 animate-spin text-blue-400" />
              <span>Scanning smart contract state machine...</span>
            </div>
          ) : pendingItems.length === 0 ? (
            <div className="p-12 text-center rounded-xl border border-slate-800 bg-slate-900/40 space-y-2">
              <CheckCircle2 className="h-8 w-8 text-slate-600 mx-auto" />
              <h4 className="text-sm font-semibold text-slate-300">
                No Pending Transfer Requests
              </h4>
              <p className="text-xs text-slate-500">
                All evidence items are securely checked in under active custody.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingItems.map((item) => {
                const e = item.evidence;
                const canApprove =
                  roles.isAdmin ||
                  (address &&
                    (address.toLowerCase() === e.assignedIO.toLowerCase() ||
                      address.toLowerCase() === e.currentCustodian.toLowerCase()));

                return (
                  <div
                    key={e.evidenceId}
                    className="p-5 rounded-xl border border-slate-800 bg-slate-900 space-y-4 shadow-sm"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                      <div>
                        <Link
                          href={`/evidence/${encodeURIComponent(e.evidenceId)}`}
                          className="text-sm font-bold font-mono text-blue-400 hover:underline"
                        >
                          {e.evidenceId}
                        </Link>
                        <span className="text-xs text-slate-400 ml-2">
                          Case: <span className="font-mono text-slate-300">{item.caseNumber}</span>
                        </span>
                      </div>

                      <span className="px-2 py-0.5 text-[10px] font-mono uppercase rounded bg-amber-950/80 text-amber-300 border border-amber-800/60 w-fit">
                        Status: Transfer Requested
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase block">
                          Current Custodian
                        </span>
                        <span className="text-slate-300 break-all">{e.currentCustodian}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-amber-400 uppercase block">
                          Requested By (Pending Custodian)
                        </span>
                        <span className="text-amber-300 break-all">{e.pendingCustodian}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/60">
                      <span className="text-[11px] text-slate-400">
                        {canApprove
                          ? "You are authorized to approve or reject this transfer."
                          : "Authorization restricted to assigned Investigating Officer or current custodian."}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCancelTransfer(e.evidenceId)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-rose-300 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
                        >
                          Reject
                        </button>

                        <button
                          onClick={() => handleApproveTransfer(e.evidenceId)}
                          disabled={!canApprove}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-40 rounded-md transition-colors shadow-sm"
                        >
                          Approve Transfer
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Transaction Modal */}
      <TransactionModal
        status={txStatus}
        title="Custody Handover Transaction"
        onClose={() => setTxStatus({ step: "idle", message: "" })}
      />
    </div>
  );
}

export default function CustodyTransferPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading transfer module...</div>}>
      <TransferContent />
    </React.Suspense>
  );
}
