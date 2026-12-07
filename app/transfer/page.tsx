"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useWallet } from "../../components/wallet/WalletContext";
import { getContract, parseBlockchainError } from "../../lib/blockchain/client";
import { CustodyStatus, EvidenceOnChain, TxStatus } from "../../lib/types";
import { fetchIPFSJSON } from "../../lib/ipfs/client";
import { TransactionModal } from "../../components/TransactionModal";

interface PendingTransferItem {
  evidence: EvidenceOnChain;
  caseNumber?: string;
}

function TransferContent() {
  const searchParams = useSearchParams();
  const prefillId = searchParams.get("id") || "";
  const initialTab =
    searchParams.get("tab") === "pending" ? "PENDING" : "REQUEST";

  const { isConnected, roles, address } = useWallet();

  const [activeTab, setActiveTab] = useState<"REQUEST" | "PENDING">(initialTab);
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

          let caseNumber: string | undefined;
          try {
            const meta = await fetchIPFSJSON(onChain.encryptedMetadataHash);
            if (meta?.caseNumber) caseNumber = meta.caseNumber;
          } catch {
            // metadata unavailable
          }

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
        message: `Custody transfer request for ${targetEvidenceId.trim()} submitted. Waiting for Investigating Officer approval.`,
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
        message: `Transfer for ${id} approved. Custody moves only after the receiving custodian photographs the item and confirms receipt.`,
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
        message: `Transfer request for ${id} was declined and cancelled.`,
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
    return `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;
  };

  return (
    <div>
      <div className="row" style={{ alignItems: "flex-start", marginBottom: "6px" }}>
        <div style={{ flex: "2 1 300px" }}>
          <h1>Transfers</h1>
          <p className="ec-sub">Move custody from one person to the next.</p>
        </div>
        {activeTab === "PENDING" && (
          <div style={{ flex: "0 0 auto" }}>
            <button
              type="button"
              onClick={loadPendingTransfers}
              disabled={loadingPending}
              className="bt2"
            >
              {loadingPending ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        )}
      </div>

      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "REQUEST"}
          className={activeTab === "REQUEST" ? "on" : undefined}
          onClick={() => setActiveTab("REQUEST")}
        >
          Request custody
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "PENDING"}
          className={activeTab === "PENDING" ? "on" : undefined}
          onClick={() => {
            setActiveTab("PENDING");
            loadPendingTransfers();
          }}
        >
          <span>Pending authorizations</span>
          {pendingItems.length > 0 && (
            <span className="p a">{pendingItems.length}</span>
          )}
        </button>
      </div>

      {activeTab === "REQUEST" && (
        <form onSubmit={handleRequestTransfer} style={{ maxWidth: "520px" }}>
          <p style={{ marginTop: 0 }}>
            Enter the evidence ID. The investigating officer is asked to approve.
          </p>

          <div className="f">
            <label htmlFor="transfer-evidence-id">
              Evidence ID <i>required</i>
            </label>
            <input
              id="transfer-evidence-id"
              type="text"
              required
              className="in mono"
              placeholder="e.g. ITEM-5075"
              value={targetEvidenceId}
              onChange={(e) => setTargetEvidenceId(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={txStatus.step !== "idle" && txStatus.step !== "error"}
            className="btn"
          >
            Submit request
          </button>

          {!roles.isCustodian && isConnected && (
            <div className="note note-warn" style={{ marginTop: "16px" }}>
              Your connected wallet does not currently hold{" "}
              <span className="mono">CUSTODIAN_ROLE</span> on the smart
              contract (even if it holds Administrator). Grant{" "}
              <span className="mono">CUSTODIAN_ROLE</span> in the Admin console
              before submitting a request.
            </div>
          )}
        </form>
      )}

      {activeTab === "PENDING" && (
        <div>
          {loadingPending ? (
            <div className="note">Scanning pending custody requests…</div>
          ) : pendingItems.length === 0 ? (
            <div className="empty">
              <h3>No pending transfer requests</h3>
              <p>
                All registered evidence items are currently checked in under
                active custody.
              </p>
            </div>
          ) : (
            <div>
              {pendingItems.map((item) => {
                const e = item.evidence;
                const canApprove =
                  roles.isAdmin ||
                  (address &&
                    (address.toLowerCase() === e.assignedIO.toLowerCase() ||
                      address.toLowerCase() ===
                        e.currentCustodian.toLowerCase()));

                return (
                  <div key={e.evidenceId} style={{ marginBottom: "18px" }}>
                    <div className="li">
                      <span>
                        <Link
                          href={`/evidence/${encodeURIComponent(e.evidenceId)}`}
                          className="mono"
                          style={{ textDecoration: "none" }}
                        >
                          <b>{e.evidenceId}</b>
                        </Link>
                        {item.caseNumber ? ` · ${item.caseNumber}` : ""}
                        <br />
                        <small>
                          Requested by{" "}
                          <span className="mono" title={e.pendingCustodian}>
                            {truncateAddress(e.pendingCustodian)}
                          </span>{" "}
                          · current custodian{" "}
                          <span className="mono" title={e.currentCustodian}>
                            {truncateAddress(e.currentCustodian)}
                          </span>
                        </small>
                      </span>
                      <span className="p a">Awaiting approval</span>
                    </div>

                    <div style={{ padding: "14px 0 4px" }}>
                      <div
                        style={{
                          display: "flex",
                          gap: "8px",
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleApproveTransfer(e.evidenceId)}
                          disabled={!canApprove}
                          className="btn"
                        >
                          Approve request
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelTransfer(e.evidenceId)}
                          className="bt2"
                        >
                          Decline
                        </button>
                      </div>
                      <p
                        style={{
                          color: "#4a505a",
                          fontSize: "13px",
                          margin: "8px 0 0",
                        }}
                      >
                        {canApprove
                          ? `Approving does not move the item. Custody changes only when ${truncateAddress(e.pendingCustodian)} confirms receipt.`
                          : "Authorization restricted to the assigned investigating officer, current custodian, or administrator."}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <TransactionModal
        status={txStatus}
        title="Custody handover transaction"
        onClose={() => setTxStatus({ step: "idle", message: "" })}
      />
    </div>
  );
}

export default function CustodyTransferPage() {
  return (
    <React.Suspense fallback={<div className="note">Loading transfers…</div>}>
      <TransferContent />
    </React.Suspense>
  );
}
