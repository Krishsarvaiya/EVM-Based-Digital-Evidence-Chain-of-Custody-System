"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "../components/wallet/WalletContext";
import { getContract } from "../lib/blockchain/client";
import {
  Shield,
  FileCheck,
  ArrowRightLeft,
  Camera,
  Search,
  Settings,
  Lock,
  Database,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

export default function HomePage() {
  const { isConnected, roles, address, connectWallet } = useWallet();
  const [totalEvidence, setTotalEvidence] = useState<number>(0);
  const [loadingStats, setLoadingStats] = useState<boolean>(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const contract = await getContract(false);
        const count = await contract.getEvidenceCount();
        setTotalEvidence(Number(count));
      } catch (err) {
        console.error("Error reading contract stats:", err);
      } finally {
        setLoadingStats(false);
      }
    }
    loadStats();
  }, [isConnected]);

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <div className="relative rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950 p-8 sm:p-10 shadow-2xl overflow-hidden">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-950/70 border border-blue-800/60 text-blue-400 text-xs font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse"></span>
            EVM Layer 2 • Solidity v0.8.20 • IPFS Content Addressing
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Forensic Digital Evidence Chain of Custody
          </h1>

          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            A cryptographically immutable ledger ensuring non-repudiation, client-side AES-256 privacy protection, decentralized IPFS artifact storage, and mandatory photographic proof-of-condition verification across law enforcement handovers.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            {!isConnected ? (
              <button
                onClick={connectWallet}
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm shadow-md transition-all flex items-center gap-2"
              >
                Connect Forensic Wallet
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <Link
                href="/evidence"
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm shadow-md transition-all flex items-center gap-2"
              >
                Open Evidence Ledger
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}

            <Link
              href="/audit"
              className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs sm:text-sm border border-slate-700 transition-all flex items-center gap-2"
            >
              <Search className="h-4 w-4 text-slate-400" />
              Auditor Verification Tool
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-mono tracking-wider">Registered Items</span>
            <Database className="h-4 w-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {loadingStats ? "..." : totalEvidence}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Locked on EVM smart contract
          </span>
        </div>

        <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-mono tracking-wider">Storage Protocol</span>
            <Lock className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">IPFS / Pinata</div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Content-addressed SHA-256 CIDs
          </span>
        </div>

        <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-mono tracking-wider">Privacy Engine</span>
            <Shield className="h-4 w-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">AES-256</div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Zero plaintext metadata on-chain
          </span>
        </div>

        <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-mono tracking-wider">Connected Role</span>
            <CheckCircle2 className="h-4 w-4 text-amber-400" />
          </div>
          <div className="text-base font-bold text-white font-mono">
            {roles.isAdmin
              ? "System Admin"
              : roles.isOfficer
              ? "Investigating Officer"
              : roles.isCustodian
              ? "Receiving Custodian"
              : roles.isAuditor
              ? "Court Auditor"
              : isConnected
              ? "Unassigned Role"
              : "Wallet Disconnected"}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            OpenZeppelin AccessControl RBAC
          </span>
        </div>
      </div>

      {/* Role-Specific Portals */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold uppercase tracking-wider text-slate-300">
          Operational Role Portals
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Officer Portal */}
          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 flex flex-col justify-between space-y-4 hover:border-slate-700 transition-colors">
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-blue-950/80 border border-blue-800/60 text-blue-400 w-fit">
                <Shield className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-white">Investigating Officer</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Intake physical evidence, encrypt sensitive case notes and incident locations, upload initial photographs to IPFS, and authorize custody handover requests.
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/register"
                className="w-full text-center py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"
              >
                Register Evidence
              </Link>
              <Link
                href="/transfer"
                className="w-full text-center py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              >
                Review Transfer Requests
              </Link>
            </div>
          </div>

          {/* Custodian Portal */}
          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 flex flex-col justify-between space-y-4 hover:border-slate-700 transition-colors">
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-emerald-950/80 border border-emerald-800/60 text-emerald-400 w-fit">
                <ArrowRightLeft className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-white">Receiving Custodian</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Initiate formal custody requests for laboratory transfer or court presentation. Capture mandatory physical proof-of-condition photos and confirm receipt on-chain.
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/transfer"
                className="w-full text-center py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
              >
                Request Custody
              </Link>
              <Link
                href="/receive"
                className="w-full text-center py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              >
                Capture Condition & Confirm Receipt
              </Link>
            </div>
          </div>

          {/* Auditor & Court Official Portal */}
          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 flex flex-col justify-between space-y-4 hover:border-slate-700 transition-colors">
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-amber-950/80 border border-amber-800/60 text-amber-400 w-fit">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-white">Court & Auditor Verification</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Inspect complete end-to-end evidence history, compare intake photographs against transfer condition snapshots, and cryptographically verify IPFS multihashes.
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/audit"
                className="w-full text-center py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white transition-colors"
              >
                Audit Evidence Lifecycle
              </Link>
              <Link
                href="/evidence"
                className="w-full text-center py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              >
                Browse All Ledger Items
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
