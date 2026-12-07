"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useWallet } from "../../components/wallet/WalletContext";
import { getContract, parseBlockchainError } from "../../lib/blockchain/client";
import {
  CustodyRecord,
  CustodyStatus,
  EvidenceOnChain,
  TxStatus,
} from "../../lib/types";
import { fetchIPFSJSON, getIPFSGatewayUrl } from "../../lib/ipfs/client";
import { CameraCapture } from "../../components/camera/CameraCapture";
import { TransactionModal } from "../../components/TransactionModal";

interface ApprovedTransferItem {
  evidence: EvidenceOnChain;
  caseNumber?: string;
  initialImageCid?: string;
  intakeTimestamp?: number;
}

function CameraOutlineSvg() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 8h4l2-3h6l2 3h4v12H3z M15.5 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0" />
    </svg>
  );
}

function ReceiveContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillId = searchParams.get("id") || "";

  const { isConnected, address } = useWallet();

  const [approvedItems, setApprovedItems] = useState<ApprovedTransferItem[]>(
    []
  );
  const [selectedId, setSelectedId] = useState<string>(prefillId);
  const [statusNote, setStatusNote] = useState<string>(
    "Forensic tamper seals inspected and verified intact upon intake."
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

          let caseNumber: string | undefined;
          let initialImageCid: string | undefined;
          let intakeTimestamp: number | undefined;

          try {
            const meta = await fetchIPFSJSON(onChain.encryptedMetadataHash);
            if (meta?.caseNumber) caseNumber = meta.caseNumber;
            if (meta?.initialImageCid) initialImageCid = meta.initialImageCid;
          } catch {
            // metadata unavailable
          }

          try {
            const histData = await contract.getCustodyHistory(id);
            const formatted: CustodyRecord[] = histData.map((h: any) => ({
              custodian: h.custodian,
              ipfsHash: h.ipfsHash,
              timestamp: Number(h.timestamp),
              statusNote: h.statusNote,
            }));
            if (formatted.length > 0) {
              initialImageCid = initialImageCid || formatted[0].ipfsHash;
              intakeTimestamp = formatted[0].timestamp;
            }
          } catch {
            // history unavailable
          }

          list.push({
            evidence: onChain,
            caseNumber,
            initialImageCid,
            intakeTimestamp,
          });
        }
      }

      setApprovedItems(list);
      if (list.length > 0) {
        const ownMatch = address
          ? list.find(
              (i) =>
                i.evidence.pendingCustodian.toLowerCase() ===
                address.toLowerCase()
            )
          : undefined;
        const currentSelected = list.find(
          (i) => i.evidence.evidenceId === selectedId
        );

        if (prefillId && list.some((i) => i.evidence.evidenceId === prefillId)) {
          setSelectedId(prefillId);
        } else if (
          currentSelected &&
          (!ownMatch ||
            currentSelected.evidence.pendingCustodian.toLowerCase() ===
              address?.toLowerCase())
        ) {
          // keep current selection
        } else if (ownMatch) {
          setSelectedId(ownMatch.evidence.evidenceId);
        } else {
          setSelectedId(list[0].evidence.evidenceId);
        }
      }
    } catch (err) {
      console.error("Error loading approved transfers:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovedTransfers();
  }, [isConnected, address]);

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
      alert(
        "Mandatory physical condition photograph is required before confirming custody receipt."
      );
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
        message: `Custody receipt for ${selectedId} confirmed. You are now the active on-chain custodian.`,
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

  const truncateAddress = (addr: string) => {
    if (!addr) return "N/A";
    return `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;
  };

  const formatDate = (timestampSeconds?: number) => {
    if (!timestampSeconds) return "";
    return new Date(timestampSeconds * 1000).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const isPendingCustodian = Boolean(
    selectedItem &&
      address &&
      address.toLowerCase() ===
        selectedItem.evidence.pendingCustodian.toLowerCase()
  );

  return (
    <div>
      <div className="row" style={{ alignItems: "flex-start", marginBottom: "6px" }}>
        <div style={{ flex: "2 1 300px" }}>
          <h1>Receive &amp; condition</h1>
          <p className="ec-sub">
            Match the package to the record, then photograph its condition.
          </p>
        </div>
        <div style={{ flex: "0 0 auto" }}>
          <button
            type="button"
            onClick={loadApprovedTransfers}
            disabled={loading}
            className="bt2"
            style={{ border: 0, background: "none", color: "#4a505a" }}
          >
            {loading ? "Refreshing…" : "Refresh approved items"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="note">Checking for approved transfers…</div>
      ) : approvedItems.length === 0 ? (
        <div className="empty">
          <h3>No transfers currently awaiting receipt</h3>
          <p>
            Before custody can be received, an authorized investigating officer
            must approve a pending transfer request.
          </p>
          <Link href="/transfer" className="btn">
            Check transfer requests
          </Link>
        </div>
      ) : (
        <form onSubmit={handleConfirmReceipt}>
          {approvedItems.length > 1 && (
            <div className="f" style={{ maxWidth: "480px" }}>
              <label htmlFor="receive-item-select">Approved evidence item</label>
              <select
                id="receive-item-select"
                className="in mono"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {approvedItems.map((item) => {
                  const isMine =
                    address &&
                    item.evidence.pendingCustodian.toLowerCase() ===
                      address.toLowerCase();
                  return (
                    <option
                      key={item.evidence.evidenceId}
                      value={item.evidence.evidenceId}
                    >
                      {item.evidence.evidenceId} —{" "}
                      {item.caseNumber || "Unassigned case"}{" "}
                      {isMine
                        ? "(Assigned to you)"
                        : `(Assigned to ${truncateAddress(item.evidence.pendingCustodian)})`}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {selectedItem && (
            <>
              <div
                className="row"
                style={{
                  border: "1px solid #d8e2df",
                  padding: "14px",
                  borderRadius: "4px",
                  alignItems: "center",
                }}
              >
                <div>
                  <small style={{ color: "#526763" }}>Evidence ID</small>
                  <br />
                  <b className="mono">{selectedItem.evidence.evidenceId}</b>
                </div>
                <div>
                  <small style={{ color: "#526763" }}>Case number</small>
                  <br />
                  <b className="mono">
                    {selectedItem.caseNumber || "Unassigned"}
                  </b>
                </div>
                <div>
                  <small style={{ color: "#526763" }}>Pending custodian</small>
                  <br />
                  <b
                    className="mono"
                    title={selectedItem.evidence.pendingCustodian}
                  >
                    {truncateAddress(selectedItem.evidence.pendingCustodian)}
                  </b>
                </div>
                <div>
                  <span className="p b">Approved · awaiting receipt</span>
                </div>
              </div>

              {isConnected && !isPendingCustodian && (
                <div className="note note-warn" style={{ marginTop: "14px" }}>
                  This handover is assigned to{" "}
                  <span className="mono">
                    {selectedItem.evidence.pendingCustodian}
                  </span>
                  . Only that designated custodian can confirm receipt on-chain.
                </div>
              )}

              <div className="cols" style={{ marginTop: "20px" }}>
                <div>
                  <b style={{ display: "block", marginBottom: "6px" }}>
                    Original intake photograph
                  </b>
                  <div className="ph" role="img" aria-label="Intake photo">
                    {selectedItem.initialImageCid ? (
                      <>
                        <img
                          src={getIPFSGatewayUrl(selectedItem.initialImageCid)}
                          alt="Original intake photograph"
                          style={{
                            maxWidth: "100%",
                            maxHeight: "220px",
                            objectFit: "contain",
                            borderRadius: "4px",
                          }}
                        />
                        <span className="mono" style={{ fontSize: "12px" }}>
                          {truncateAddress(selectedItem.evidence.assignedIO)}
                          {selectedItem.intakeTimestamp
                            ? ` · ${formatDate(selectedItem.intakeTimestamp)}`
                            : ""}
                        </span>
                      </>
                    ) : (
                      <>
                        <CameraOutlineSvg />
                        <span>Intake photograph unavailable</span>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <CameraCapture
                    onCaptureCompleted={(cid) => setProofCid(cid)}
                    label="Condition photograph, today"
                    required={true}
                  />
                </div>
              </div>

              <div className="f" style={{ marginTop: "20px" }}>
                <label htmlFor="receive-note">
                  Inspection remarks &amp; seal condition
                </label>
                <textarea
                  id="receive-note"
                  rows={2}
                  className="in"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Document package wear, seal integrity, or storage locker..."
                />
              </div>

              <p
                style={{
                  marginTop: "18px",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="submit"
                  disabled={
                    !proofCid ||
                    (isConnected && !isPendingCustodian) ||
                    (txStatus.step !== "idle" && txStatus.step !== "error")
                  }
                  className="btn"
                >
                  Confirm receipt
                </button>
                <small style={{ color: "#4a505a" }}>
                  Available once the condition photograph is added.
                </small>
              </p>
            </>
          )}
        </form>
      )}

      <TransactionModal
        status={txStatus}
        title="Custody receipt confirmation"
        onClose={() => setTxStatus({ step: "idle", message: "" })}
        onSuccessAction={() =>
          router.push(`/evidence/${encodeURIComponent(selectedId)}`)
        }
        successActionLabel="View updated evidence record"
      />
    </div>
  );
}

export default function ReceiveCustodyPage() {
  return (
    <React.Suspense fallback={<div className="note">Loading receipt module…</div>}>
      <ReceiveContent />
    </React.Suspense>
  );
}
