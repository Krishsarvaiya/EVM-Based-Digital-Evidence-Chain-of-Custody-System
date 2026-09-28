"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWallet } from "./wallet/WalletContext";
import { EXPECTED_CHAIN_ID, CHAIN_NAME } from "../lib/blockchain/client";
import {
  Shield,
  FileCheck,
  ArrowRightLeft,
  Camera,
  Search,
  Settings,
  AlertTriangle,
  Wallet,
  LogOut,
  ChevronRight,
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const {
    address,
    isConnected,
    isCorrectNetwork,
    roles,
    connectWallet,
    disconnectWallet,
    switchNetwork,
  } = useWallet();

  const navItems = [
    { label: "Evidence Ledger", href: "/evidence", icon: FileCheck },
    { label: "Register Item", href: "/register", icon: Shield, officerOnly: true },
    { label: "Transfer", href: "/transfer", icon: ArrowRightLeft, custodianOnly: true },
    { label: "Receive & Condition", href: "/receive", icon: Camera, custodianOnly: true },
    { label: "Audit & Verify", href: "/audit", icon: Search },
    { label: "Admin Console", href: "/admin", icon: Settings, adminOnly: true },
  ];

  const truncateAddress = (addr: string) => {
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-6">
          <Link href="/evidence" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-400 group-hover:bg-blue-600/30 group-hover:border-blue-400 transition-colors">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight text-white block">
                EvidenceChain
              </span>
              <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 block -mt-1">
                EVM Forensic Custody
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    isActive
                      ? "bg-slate-800 text-blue-400 border border-slate-700 shadow-sm"
                      : "text-slate-300 hover:text-white hover:bg-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Section: Network & Wallet */}
        <div className="flex items-center gap-3">
          {isConnected && !isCorrectNetwork && (
            <button
              onClick={switchNetwork}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-amber-300 bg-amber-950/50 border border-amber-600/50 rounded-md hover:bg-amber-900/50 transition-colors"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Switch to {CHAIN_NAME}</span>
            </button>
          )}

          {isConnected && isCorrectNetwork && (
            <div className="hidden sm:flex items-center gap-1.5">
              {roles.isAdmin && (
                <span className="px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded bg-purple-950/80 text-purple-300 border border-purple-800/60">
                  Admin
                </span>
              )}
              {roles.isOfficer && (
                <span className="px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded bg-blue-950/80 text-blue-300 border border-blue-800/60">
                  Officer
                </span>
              )}
              {roles.isCustodian && (
                <span className="px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/60">
                  Custodian
                </span>
              )}
              {roles.isAuditor && (
                <span className="px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded bg-amber-950/80 text-amber-300 border border-amber-800/60">
                  Auditor
                </span>
              )}
            </div>
          )}

          {isConnected ? (
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg p-1 pl-3">
              <span className="h-2 w-2 rounded-full bg-emerald-400"></span>
              <span className="font-mono text-xs text-slate-300">
                {truncateAddress(address!)}
              </span>
              <button
                onClick={disconnectWallet}
                title="Disconnect Wallet"
                className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={connectWallet}
              className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-sm transition-colors"
            >
              <Wallet className="h-4 w-4" />
              <span>Connect Wallet</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
