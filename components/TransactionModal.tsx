"use client";

import React, { useState } from "react";
import { TxStatus } from "../lib/types";
import { Loader2, CheckCircle2, XCircle, X } from "lucide-react";

interface TransactionModalProps {
  status: TxStatus;
  title?: string;
  onClose: () => void;
  onSuccessAction?: () => void;
  successActionLabel?: string;
}

export function TransactionModal({
  status,
  title = "Blockchain ledger transaction",
  onClose,
  onSuccessAction,
  successActionLabel = "Done",
}: TransactionModalProps) {
  const [copiedHash, setCopiedHash] = useState(false);

  if (status.step === "idle") return null;

  const truncateTx = (hash?: string) => {
    if (!hash) return "";
    return `${hash.substring(0, 10)}…${hash.substring(hash.length - 8)}`;
  };

  const handleCopyHash = async () => {
    if (!status.txHash) return;
    try {
      await navigator.clipboard.writeText(status.txHash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(24, 47, 52, 0.45)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div
        className="w-full max-w-md bg-white p-6 relative"
        style={{
          border: "1px solid #d8e2df",
          borderRadius: "10px",
          boxShadow: "0 12px 32px rgba(24, 47, 52, 0.14)",
          color: "#182f34",
        }}
      >
        {(status.step === "confirmed" || status.step === "error") && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction dialog"
            className="ec-icon-btn"
            style={{ position: "absolute", top: "16px", right: "16px" }}
          >
            <X className="h-5 w-5" />
          </button>
        )}

        <div style={{ marginBottom: "18px", paddingRight: "28px" }}>
          <h3
            id="tx-modal-title"
            style={{
              margin: 0,
              fontSize: "18px",
              fontWeight: 700,
              color: "#182f34",
              letterSpacing: "-0.02em",
            }}
          >
            {title}
          </h3>
          <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#526763" }}>
            EVM smart contract state transition
          </p>
        </div>

        <div className="space-y-3" style={{ margin: "18px 0" }}>
          {/* Step 1: Preparation */}
          <div className="flex items-center gap-3">
            {status.step === "preparing" ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" style={{ color: "#135953" }} />
            ) : status.step !== "error" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "#1d6b3a" }} />
            ) : (
              <span
                className="inline-block rounded-full shrink-0"
                style={{ width: "16px", height: "16px", border: "1px solid #bdccc6" }}
              />
            )}
            <span
              style={{
                fontSize: "13px",
                fontWeight: status.step === "preparing" ? 600 : 400,
                color: status.step === "preparing" ? "#135953" : "#182f34",
              }}
            >
              Preparing cryptographic payload and IPFS pins
            </span>
          </div>

          {/* Step 2: Wallet confirmation */}
          <div className="flex items-center gap-3">
            {status.step === "waiting_wallet" ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" style={{ color: "#8a5300" }} />
            ) : status.step === "submitted" ||
              status.step === "confirming" ||
              status.step === "confirmed" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "#1d6b3a" }} />
            ) : (
              <span
                className="inline-block rounded-full shrink-0"
                style={{ width: "16px", height: "16px", border: "1px solid #bdccc6" }}
              />
            )}
            <span
              style={{
                fontSize: "13px",
                fontWeight: status.step === "waiting_wallet" ? 600 : 400,
                color: status.step === "waiting_wallet" ? "#8a5300" : "#182f34",
              }}
            >
              Waiting for wallet confirmation
            </span>
          </div>

          {/* Step 3: Confirmation */}
          <div className="flex items-center gap-3">
            {status.step === "submitted" || status.step === "confirming" ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" style={{ color: "#1b4488" }} />
            ) : status.step === "confirmed" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "#1d6b3a" }} />
            ) : (
              <span
                className="inline-block rounded-full shrink-0"
                style={{ width: "16px", height: "16px", border: "1px solid #bdccc6" }}
              />
            )}
            <span
              style={{
                fontSize: "13px",
                fontWeight:
                  status.step === "confirming" || status.step === "submitted" ? 600 : 400,
                color:
                  status.step === "confirming" || status.step === "submitted"
                    ? "#1b4488"
                    : "#182f34",
              }}
            >
              Waiting for blockchain block confirmation
            </span>
          </div>

          {status.step === "confirmed" && (
            <div className="note" style={{ marginTop: "14px" }}>
              <span className="p g" style={{ marginRight: "8px" }}>
                Transaction confirmed
              </span>
              {status.message}
            </div>
          )}

          {status.step === "error" && (
            <div className="note note-err flex items-start gap-2" style={{ marginTop: "14px" }}>
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" style={{ color: "#a3261f" }} />
              <div style={{ fontSize: "13px" }}>
                <strong style={{ display: "block", marginBottom: "2px", color: "#a3261f" }}>
                  Transaction failed
                </strong>
                <span style={{ wordBreak: "break-word" }}>
                  {status.error || status.message}
                </span>
              </div>
            </div>
          )}
        </div>

        {status.txHash && (
          <div
            className="flex items-center justify-between gap-2"
            style={{
              padding: "10px 12px",
              borderRadius: "4px",
              background: "#f5f8f6",
              border: "1px solid #d8e2df",
              marginBottom: "18px",
            }}
          >
            <div style={{ minWidth: 0 }}>
              <small style={{ display: "block", color: "#526763", fontSize: "11px" }}>
                Transaction hash
              </small>
              <span className="mono" style={{ color: "#182f34" }} title={status.txHash}>
                {truncateTx(status.txHash)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyHash}
              className="bt2 bt2-compact"
            >
              {copiedHash ? "Copied" : "Copy"}
            </button>
          </div>
        )}

        <div className="flex justify-end gap-2">
          {status.step === "error" && (
            <button type="button" onClick={onClose} className="bt2">
              Dismiss
            </button>
          )}

          {status.step === "confirmed" && (
            <button
              type="button"
              onClick={() => {
                if (onSuccessAction) onSuccessAction();
                onClose();
              }}
              className="btn"
            >
              {successActionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
