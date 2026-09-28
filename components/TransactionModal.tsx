"use client";

import React from "react";
import { TxStatus } from "../lib/types";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  X,
} from "lucide-react";

interface TransactionModalProps {
  status: TxStatus;
  title?: string;
  onClose: () => void;
  onSuccessAction?: () => void;
  successActionLabel?: string;
}

export function TransactionModal({
  status,
  title = "Blockchain Ledger Transaction",
  onClose,
  onSuccessAction,
  successActionLabel = "Done",
}: TransactionModalProps) {
  if (status.step === "idle") return null;

  const truncateTx = (hash?: string) => {
    if (!hash) return "";
    return `${hash.substring(0, 10)}...${hash.substring(hash.length - 8)}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 shadow-2xl p-6 relative">
        {/* Close Button (only if finished or error) */}
        {(status.step === "confirmed" || status.step === "error") && (
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 rounded-lg bg-blue-950/60 border border-blue-800/50 text-blue-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">{title}</h3>
            <p className="text-xs text-slate-400">EVM Smart Contract State Transition</p>
          </div>
        </div>

        {/* State Steps Indicator */}
        <div className="space-y-4 my-6">
          {/* Step 1: Preparation */}
          <div className="flex items-center gap-3">
            {status.step === "preparing" ? (
              <Loader2 className="h-5 w-5 text-blue-400 animate-spin" />
            ) : status.step !== "error" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            ) : (
              <div className="h-5 w-5 rounded-full border border-slate-700 bg-slate-800" />
            )}
            <span
              className={`text-xs font-medium ${
                status.step === "preparing"
                  ? "text-blue-400 font-semibold"
                  : "text-slate-300"
              }`}
            >
              Preparing cryptographic payload & IPFS pins...
            </span>
          </div>

          {/* Step 2: Wallet confirmation */}
          <div className="flex items-center gap-3">
            {status.step === "waiting_wallet" ? (
              <Loader2 className="h-5 w-5 text-amber-400 animate-spin" />
            ) : status.step === "submitted" ||
              status.step === "confirming" ||
              status.step === "confirmed" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            ) : (
              <div className="h-5 w-5 rounded-full border border-slate-700 bg-slate-800" />
            )}
            <span
              className={`text-xs font-medium ${
                status.step === "waiting_wallet"
                  ? "text-amber-400 font-semibold"
                  : "text-slate-300"
              }`}
            >
              Waiting for wallet confirmation...
            </span>
          </div>

          {/* Step 3: Transaction broadcast & Mining */}
          <div className="flex items-center gap-3">
            {status.step === "submitted" || status.step === "confirming" ? (
              <Loader2 className="h-5 w-5 text-indigo-400 animate-spin" />
            ) : status.step === "confirmed" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            ) : (
              <div className="h-5 w-5 rounded-full border border-slate-700 bg-slate-800" />
            )}
            <span
              className={`text-xs font-medium ${
                status.step === "confirming" || status.step === "submitted"
                  ? "text-indigo-400 font-semibold"
                  : "text-slate-300"
              }`}
            >
              Waiting for blockchain block confirmation...
            </span>
          </div>

          {/* Step 4: Final Success or Error */}
          {status.step === "confirmed" && (
            <div className="flex items-center gap-3 pt-2 border-t border-slate-800">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <span className="text-xs font-semibold text-emerald-400">
                Transaction confirmed ✓ State committed on-chain
              </span>
            </div>
          )}

          {status.step === "error" && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-rose-950/40 border border-rose-800/60 text-rose-300">
              <XCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-semibold block mb-0.5">Transaction Failed</span>
                <span className="text-rose-200/90 break-words">{status.error || status.message}</span>
              </div>
            </div>
          )}
        </div>

        {/* Transaction Hash */}
        {status.txHash && (
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 mb-6 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase text-slate-500 block">
                Transaction Hash
              </span>
              <span className="font-mono text-xs text-blue-300">
                {truncateTx(status.txHash)}
              </span>
            </div>
            <button
              onClick={() => navigator.clipboard.writeText(status.txHash!)}
              className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 transition-colors"
            >
              Copy Hash
            </button>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end gap-3">
          {status.step === "error" && (
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              Dismiss
            </button>
          )}

          {status.step === "confirmed" && (
            <button
              onClick={() => {
                if (onSuccessAction) onSuccessAction();
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors shadow-sm"
            >
              {successActionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
