"use client";

import React, { useState, useEffect } from "react";
import { useWallet } from "../../components/wallet/WalletContext";
import {
  getContract,
  getContractAddress,
  OFFICER_ROLE,
  CUSTODIAN_ROLE,
  AUDITOR_ROLE,
  fetchUserRoles,
  parseBlockchainError,
} from "../../lib/blockchain/client";
import { TransactionModal } from "../../components/TransactionModal";
import { TxStatus, UserRoles } from "../../lib/types";
import {
  Settings,
  Shield,
  UserCheck,
  UserX,
  Search,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Key,
} from "lucide-react";

export default function AdminConsolePage() {
  const { isConnected, roles, address, refreshRoles } = useWallet();

  const [targetAddress, setTargetAddress] = useState<string>("");
  const [inspectedRoles, setInspectedRoles] = useState<UserRoles | null>(null);
  const [inspecting, setInspecting] = useState<boolean>(false);

  const [txStatus, setTxStatus] = useState<TxStatus>({
    step: "idle",
    message: "",
  });

  const inspectAddress = async (addr: string) => {
    if (!addr.trim()) return;
    setInspecting(true);
    try {
      const r = await fetchUserRoles(addr.trim());
      setInspectedRoles(r);
    } catch (err) {
      console.error("Inspection error:", err);
    } finally {
      setInspecting(false);
    }
  };

  const handleGrantRole = async (roleName: "OFFICER" | "CUSTODIAN" | "AUDITOR") => {
    if (!targetAddress.trim()) {
      alert("Please enter a valid wallet address.");
      return;
    }

    const roleBytes =
      roleName === "OFFICER"
        ? OFFICER_ROLE
        : roleName === "CUSTODIAN"
        ? CUSTODIAN_ROLE
        : AUDITOR_ROLE;

    try {
      setTxStatus({
        step: "waiting_wallet",
        message: `Granting ${roleName}_ROLE to ${targetAddress.trim()}...`,
      });

      const contract = await getContract(true);
      const tx = await contract.grantRole(roleBytes, targetAddress.trim());

      setTxStatus({
        step: "confirming",
        message: "Confirming role grant on blockchain...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: `Successfully granted ${roleName}_ROLE to ${targetAddress.trim()}`,
        txHash: receipt.hash,
      });

      inspectAddress(targetAddress.trim());
      refreshRoles();
    } catch (err: any) {
      console.error("Grant role error:", err);
      setTxStatus({
        step: "error",
        message: "Role assignment failed",
        error: parseBlockchainError(err),
      });
    }
  };

  const handleRevokeRole = async (roleName: "OFFICER" | "CUSTODIAN" | "AUDITOR") => {
    if (!targetAddress.trim()) {
      alert("Please enter a valid wallet address.");
      return;
    }

    const roleBytes =
      roleName === "OFFICER"
        ? OFFICER_ROLE
        : roleName === "CUSTODIAN"
        ? CUSTODIAN_ROLE
        : AUDITOR_ROLE;

    try {
      setTxStatus({
        step: "waiting_wallet",
        message: `Revoking ${roleName}_ROLE from ${targetAddress.trim()}...`,
      });

      const contract = await getContract(true);
      const tx = await contract.revokeRole(roleBytes, targetAddress.trim());

      setTxStatus({
        step: "confirming",
        message: "Confirming role revocation on blockchain...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: `Successfully revoked ${roleName}_ROLE from ${targetAddress.trim()}`,
        txHash: receipt.hash,
      });

      inspectAddress(targetAddress.trim());
      refreshRoles();
    } catch (err: any) {
      console.error("Revoke role error:", err);
      setTxStatus({
        step: "error",
        message: "Role revocation failed",
        error: parseBlockchainError(err),
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Settings className="h-5 w-5 text-purple-400" />
            Security & Role-Based Access Control (RBAC) Console
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Admin console: Authorize Investigating Officers, Custodians, and Court Auditors using OpenZeppelin AccessControl.
          </p>
        </div>

        <span className="px-3 py-1 rounded-full bg-purple-950/70 border border-purple-800/60 text-purple-300 text-xs font-mono">
          DEFAULT_ADMIN_ROLE
        </span>
      </div>

      {/* Contract Information */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Smart Contract Infrastructure
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase block">Contract Address</span>
            <span className="text-blue-400 break-all">{getContractAddress()}</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80">
            <span className="text-[10px] text-slate-500 uppercase block">Your Wallet Address</span>
            <span className="text-slate-300 break-all">{address || "Disconnected"}</span>
          </div>
        </div>
      </div>

      {/* Role Management Form */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-6">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
            Assign / Revoke Cryptographic Roles
          </h3>
          <p className="text-xs text-slate-400">
            Enter a target wallet address to inspect existing permissions and assign or revoke roles.
          </p>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Target Wallet Address (0x...)"
            value={targetAddress}
            onChange={(e) => setTargetAddress(e.target.value)}
            className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-200 focus:outline-none focus:border-purple-500"
          />
          <button
            onClick={() => inspectAddress(targetAddress)}
            disabled={inspecting}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
            Inspect
          </button>
        </div>

        {/* Inspected Role Cards */}
        {inspectedRoles && (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-mono text-slate-400">
                Inspecting: {inspectedRoles.rawAddress}
              </span>
              {inspectedRoles.isAdmin && (
                <span className="px-2 py-0.5 text-[10px] font-mono bg-purple-950 text-purple-300 border border-purple-800 rounded">
                  Admin
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Officer Role */}
              <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">OFFICER_ROLE</span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                      inspectedRoles.isOfficer
                        ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {inspectedRoles.isOfficer ? "Granted" : "Not Assigned"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Allows registering evidence and approving transfer handovers.
                </p>
                <div className="pt-2 flex gap-2">
                  <button
                    onClick={() => handleGrantRole("OFFICER")}
                    disabled={inspectedRoles.isOfficer}
                    className="flex-1 py-1.5 text-xs font-medium rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-30 text-white transition-colors"
                  >
                    Grant
                  </button>
                  <button
                    onClick={() => handleRevokeRole("OFFICER")}
                    disabled={!inspectedRoles.isOfficer}
                    className="flex-1 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-rose-300 transition-colors"
                  >
                    Revoke
                  </button>
                </div>
              </div>

              {/* Custodian Role */}
              <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">CUSTODIAN_ROLE</span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                      inspectedRoles.isCustodian
                        ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {inspectedRoles.isCustodian ? "Granted" : "Not Assigned"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Allows requesting custody and confirming receipt with proof photos.
                </p>
                <div className="pt-2 flex gap-2">
                  <button
                    onClick={() => handleGrantRole("CUSTODIAN")}
                    disabled={inspectedRoles.isCustodian}
                    className="flex-1 py-1.5 text-xs font-medium rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 text-white transition-colors"
                  >
                    Grant
                  </button>
                  <button
                    onClick={() => handleRevokeRole("CUSTODIAN")}
                    disabled={!inspectedRoles.isCustodian}
                    className="flex-1 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-rose-300 transition-colors"
                  >
                    Revoke
                  </button>
                </div>
              </div>

              {/* Auditor Role */}
              <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">AUDITOR_ROLE</span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                      inspectedRoles.isAuditor
                        ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {inspectedRoles.isAuditor ? "Granted" : "Not Assigned"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Designated read-only auditor or judicial official credentials.
                </p>
                <div className="pt-2 flex gap-2">
                  <button
                    onClick={() => handleGrantRole("AUDITOR")}
                    disabled={inspectedRoles.isAuditor}
                    className="flex-1 py-1.5 text-xs font-medium rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-30 text-white transition-colors"
                  >
                    Grant
                  </button>
                  <button
                    onClick={() => handleRevokeRole("AUDITOR")}
                    disabled={!inspectedRoles.isAuditor}
                    className="flex-1 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-rose-300 transition-colors"
                  >
                    Revoke
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Transaction Modal */}
      <TransactionModal
        status={txStatus}
        title="Admin Role Transaction"
        onClose={() => setTxStatus({ step: "idle", message: "" })}
      />
    </div>
  );
}
