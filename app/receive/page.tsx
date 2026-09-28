"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useWallet } from "../../components/wallet/WalletContext";
import { getContract, parseBlockchainError } from "../../lib/blockchain/client";
import { CustodyStatus, EvidenceOnChain, TxStatus } from "../../lib/types";
import { fetchIPFSJSON } from "../../lib/ipfs/client";
import { CameraCapture } from "../../components/camera/CameraCapture";
import { TransactionModal } from "../../components/TransactionModal";
import {
  Camera,
  CheckCircle2,
  FileCheck,
  Shield,
  ArrowRightLeft,
  AlertTriangle,
  RefreshCw,
  User,
  Info,
} from "lucide-react";

interface ApprovedTransferItem {
  evidence: EvidenceOnChain;
  caseNumber?: string;
}

function ReceiveContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillId = searchParams.get("id") || "";

  const { isConnected, roles, address } = useWallet();

  const [approvedItems, setApprovedItems] = useState<ApprovedTransferItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>(prefillId);
  const [statusNote, setStatusNote] = useState<string>(
    "Forensic tamper seals inspected and verified intact upon laboratory intake."
  );
  const [proofCid, setProofCid] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);

  const [txStatus, setTxStatus] = useState<TxStatus>({
    step: "idle",
    message: "",
  });

  const loadApprovedTransfers = async () => {
    setLoading(true);
    try {
      const contract = await getContract(false);
      const ids: string[] = await contract.getAllEvidenceIds();
      const list: ApprovedTransferItem[] = [];

      for (const id of ids) {
        const data = await contract.getEvidence(id);
        const status = Number(data.status);

        if (status === CustodyStatus.TransferApproved) {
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

      setApprovedItems(list);
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0].evidence.evidenceId);
      }
    } catch (err) {
      console.error("Error loading approved transfers:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovedTransfers();
  }, [isConnected]);

  const handleConfirmReceipt = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isConnected) {
      alert("Please connect your wallet first.");
      return;
    }

    if (!selectedId) {
      alert("Please select an approved evidence transfer.");
      return;
    }

    if (!proofCid) {
      alert("Mandatory physical condition photograph is required before confirming custody receipt.");
      return;
    }

    try {
      setTxStatus({
        step: "waiting_wallet",
        message: "Sign receipt confirmation with physical proof CID on blockchain...",
      });

      const contract = await getContract(true);
      const tx = await contract.confirmReceipt(
        selectedId,
        proofCid,
        statusNote || "Custody confirmed"
      );

      setTxStatus({
        step: "confirming",
        message: "Recording new custody state on EVM ledger...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: `Custody receipt for ${selectedId} confirmed! You are now the active on-chain custodian.`,
        txHash: receipt.hash,
      });
    } catch (err: any) {
      console.error("Error confirming custody receipt:", err);
      setTxStatus({
        step: "error",
        message: "Receipt confirmation failed",
        error: parseBlockchainError(err),
      });
    }
  };

  const selectedItem = approvedItems.find(
    (item) => item.evidence.evidenceId === selectedId
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Camera className="h-5 w-5 text-emerald-400" />
            Custody Handover Receipt & Proof of Condition
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Receiving Custodian Protocol: Inspect physical seals, capture mandatory snapshot, and commit receipt to ledger.
          </p>
        </div>

        <button
          onClick={loadApprovedTransfers}
          disabled={loading}
          className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Approved Items
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 text-xs flex flex-col items-center gap-3">
          <RefreshCw className="h-5 w-5 animate-spin text-emerald-400" />
          <span>Checking for approved transfers...</span>
        </div>
      ) : approvedItems.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-slate-800 bg-slate-900/40 space-y-3">
          <CheckCircle2 className="h-8 w-8 text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-300">
            No Transfers Currently Awaiting Receipt
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Before custody can be received, an authorized Investigating Officer must approve a pending transfer request.
          </p>
          <Link
            href="/transfer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors mt-2"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Check Transfer Requests
          </Link>
        </div>
      ) : (
        <form onSubmit={handleConfirmReceipt} className="space-y-6">
          {/* Step 1: Select Approved Evidence Item */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              1. Select Approved Evidence Item for Receipt
            </h3>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Approved Evidence Item *
              </label>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono font-bold text-blue-400 focus:outline-none focus:border-blue-500"
              >
                {approvedItems.map((item) => (
                  <option key={item.evidence.evidenceId} value={item.evidence.evidenceId}>
                    {item.evidence.evidenceId} — Case: {item.caseNumber} (Awaiting:{" "}
                    {item.evidence.pendingCustodian.substring(0, 8)}...)
                  </option>
                ))}
              </select>
            </div>

            {selectedItem && (
              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">
                    Current Outgoing Custodian
                  </span>
                  <span className="text-slate-300 break-all">
                    {selectedItem.evidence.currentCustodian}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-400 uppercase block">
                    Designated Pending Custodian
                  </span>
                  <span className="text-emerald-300 break-all">
                    {selectedItem.evidence.pendingCustodian}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Mandatory Camera Proof-of-Condition */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Camera className="h-4 w-4 text-emerald-400" />
                2. Mandatory Physical Condition Photograph *
              </h3>
              <span className="text-[10px] font-mono uppercase bg-rose-950/80 text-rose-300 border border-rose-800/60 px-2 py-0.5 rounded">
                Mandatory Forensic Requirement
              </span>
            </div>

            <CameraCapture
              onCaptureCompleted={(cid) => {
                setProofCid(cid);
              }}
              label="Real-Time Handover Condition Photo"
              required={true}
            />

            {proofCid && (
              <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-800/50 flex items-center gap-2 text-xs font-mono text-emerald-300">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Proof CID Locked: {proofCid}</span>
              </div>
            )}
          </div>

          {/* Step 3: Intake Condition Notes */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              3. Custody Intake Status Note
            </h3>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-1">
                Inspection Remarks & Seal Condition
              </label>
              <textarea
                rows={2}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Document any package wear, seal integrity, storage location (e.g. Evidence Locker C-12)..."
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Submit Receipt */}
          <div className="flex justify-end gap-4 pt-2">
            <button
              type="submit"
              disabled={!proofCid || (txStatus.step !== "idle" && txStatus.step !== "error")}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold text-xs rounded-lg transition-colors shadow-md flex items-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm Custody Receipt & Commit Proof to Ledger
            </button>
          </div>
        </form>
      )}

      {/* Transaction Modal */}
      <TransactionModal
        status={txStatus}
        title="Custody Receipt Confirmation"
        onClose={() => setTxStatus({ step: "idle", message: "" })}
        onSuccessAction={() =>
          router.push(`/evidence/${encodeURIComponent(selectedId)}`)
        }
        successActionLabel="View Updated Evidence History"
      />
    </div>
  );
}

export default function ReceiveCustodyPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading receipt module...</div>}>
      <ReceiveContent />
    </React.Suspense>
  );
}
