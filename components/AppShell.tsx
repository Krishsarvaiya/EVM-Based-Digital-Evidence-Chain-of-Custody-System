"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWallet } from "./wallet/WalletContext";
import { CHAIN_NAME } from "../lib/blockchain/client";

function NavIcon({ path }: { path: string }) {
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
      <path d={path} />
    </svg>
  );
}

const PRIMARY_NAV = [
  {
    label: "Overview",
    href: "/",
    iconPath: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  },
  {
    label: "Evidence ledger",
    href: "/evidence",
    iconPath: "M4 4h15v16H4z M8 4v16 M11 9h5 M11 13h5",
  },
  {
    label: "Register evidence",
    href: "/register",
    iconPath: "M5 3h10l4 4v14H5z M12 10v7 M9 13.5h6",
  },
  {
    label: "Transfers",
    href: "/transfer",
    iconPath: "M3 7h17l-4-4 M21 17H4l4 4",
  },
  {
    label: "Receive & condition",
    href: "/receive",
    iconPath:
      "M3 8h4l2-3h6l2 3h4v12H3z M15.5 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  },
  {
    label: "Audit & verify",
    href: "/audit",
    iconPath:
      "M15 3H4v18h8 M8 7h5 M8 11h3 M20 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M19 17l3 4",
  },
];

const ADMIN_NAV = {
  label: "Admin console",
  href: "/admin",
  iconPath: "M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5z M9 12l2 2 4-5",
};

function getPageTitle(pathname: string): string {
  if (pathname === "/") return "Evidence workspace";
  if (pathname === "/evidence") return "Evidence ledger";
  if (pathname.startsWith("/evidence/")) return "Evidence record";
  if (pathname === "/register") return "Register evidence";
  if (pathname === "/transfer") return "Transfers";
  if (pathname === "/receive") return "Receive & condition";
  if (pathname === "/audit") return "Audit & verify";
  if (pathname === "/admin") return "Admin console";
  return "Evidence workspace";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const [drawerOpen, setDrawerOpen] = useState(false);

  const {
    address,
    isConnected,
    isCorrectNetwork,
    roles,
    connectWallet,
    disconnectWallet,
    switchNetwork,
  } = useWallet();

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const pageTitle = getPageTitle(pathname);

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const truncateAddress = (addr: string) =>
    `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;

  const activeRoleLabels: string[] = [];
  if (isConnected && isCorrectNetwork) {
    if (roles.isAdmin) activeRoleLabels.push("Admin");
    if (roles.isOfficer) activeRoleLabels.push("Officer");
    if (roles.isCustodian) activeRoleLabels.push("Custodian");
    if (roles.isAuditor) activeRoleLabels.push("Auditor");
  }

  return (
    <div className={`ec-shell${drawerOpen ? " ec-drawer-open" : ""}`}>
      {drawerOpen && (
        <div
          className="fixed inset-x-0 bottom-0 z-20 bg-black/15 md:hidden"
          style={{ top: "57px" }}
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className="ec-aside" aria-label="Workspace navigation">
        <Link href="/" className="ec-brand">
          <NavIcon path="M4 4h15v16H4z M8 4v16 M11 9h5 M11 13h5" />
          <span>EvidenceChain</span>
        </Link>

        <nav className="ec-nav">
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={isRouteActive(item.href) ? "active" : undefined}
            >
              <NavIcon path={item.iconPath} />
              <span>{item.label}</span>
            </Link>
          ))}

          <hr />

          <Link
            href={ADMIN_NAV.href}
            className={isRouteActive(ADMIN_NAV.href) ? "active" : undefined}
          >
            <NavIcon path={ADMIN_NAV.iconPath} />
            <span>{ADMIN_NAV.label}</span>
          </Link>
        </nav>

        <footer className="ec-aside-footer">
          EVM Chain of Custody &nbsp;·&nbsp; OpenZeppelin RBAC
        </footer>
      </aside>

      <main className="ec-main">
        <header className="ec-bar">
          <div className="ec-bar-left">
            <button
              id="menu"
              type="button"
              className="ec-menu-btn"
              aria-label="Toggle navigation"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((prev) => !prev)}
            >
              ☰
            </button>
            <span className="truncate">
              Workspace &nbsp;/&nbsp;{" "}
              <b className="ec-crumb-current">{pageTitle}</b>
            </span>
          </div>

          <div className="ec-wallet-bar">
            {isConnected && !isCorrectNetwork && (
              <button
                type="button"
                onClick={switchNetwork}
                className="p a"
                style={{ cursor: "pointer", border: "1px solid #d8c39b", padding: "6px 10px" }}
              >
                Switch to {CHAIN_NAME}
              </button>
            )}

            {isConnected && isCorrectNetwork && activeRoleLabels.length > 0 && (
              <div className="hidden sm:flex items-center gap-1.5">
                {activeRoleLabels.map((roleLabel) => (
                  <span key={roleLabel} className="p g">
                    {roleLabel}
                  </span>
                ))}
              </div>
            )}

            {isConnected && address ? (
              <div className="ec-wallet-pill">
                <span className="ec-wallet-dot" aria-hidden="true" />
                <span className="mono" title={address}>
                  {truncateAddress(address)}
                </span>
                <button
                  type="button"
                  onClick={disconnectWallet}
                  title="Disconnect wallet"
                  aria-label="Disconnect wallet"
                  className="ec-icon-btn"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9" />
                  </svg>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={connectWallet}
                className="btn"
                style={{ minHeight: "36px", padding: "6px 12px", fontSize: "13px" }}
              >
                Connect wallet
              </button>
            )}
          </div>
        </header>

        <div className="ec-page">{children}</div>
      </main>
    </div>
  );
}
