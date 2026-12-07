"use client";

import React, { useState, useEffect, useRef } from "react";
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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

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
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [accountMenuOpen]);

  const pageTitle = getPageTitle(pathname);

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const truncateAddress = (addr: string) =>
    `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;

  const activeRoleLabels: string[] = [];
  const shortRoleLabels: string[] = [];
  if (isConnected && isCorrectNetwork) {
    if (roles.isOfficer) {
      activeRoleLabels.push("Investigating officer");
      shortRoleLabels.push("Officer");
    }
    if (roles.isCustodian) {
      activeRoleLabels.push("Receiving custodian");
      shortRoleLabels.push("Custodian");
    }
    if (roles.isAuditor) {
      activeRoleLabels.push("Court auditor");
      shortRoleLabels.push("Auditor");
    }
    if (roles.isAdmin) {
      activeRoleLabels.push("Administrator");
      shortRoleLabels.push("Admin");
    }
  }

  const primaryRoleSummary =
    shortRoleLabels.length > 0 ? shortRoleLabels.join(", ") : "Read-only";

  const handleCopyAddress = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      // ignore
    }
  };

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
          EvidenceChain &nbsp;·&nbsp; Chain of Custody Ledger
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

          <div className="ec-wallet-bar" ref={accountMenuRef}>
            {isConnected && !isCorrectNetwork && (
              <button
                type="button"
                onClick={switchNetwork}
                className="bt2 bt2-compact"
                style={{ color: "#8a5300", borderColor: "#d8c39b", background: "#fff6e5" }}
              >
                Switch to {CHAIN_NAME}
              </button>
            )}

            {isConnected && address ? (
              <>
                <button
                  type="button"
                  className="ec-account-btn"
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                >
                  <span
                    className={`ec-wallet-dot${isCorrectNetwork ? "" : " warn"}`}
                    aria-hidden="true"
                  />
                  {isCorrectNetwork && (
                    <span className="hidden sm:inline ec-account-role">
                      {primaryRoleSummary} ·
                    </span>
                  )}
                  <span className="mono" style={{ fontSize: "12.5px" }}>
                    {truncateAddress(address)}
                  </span>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ color: "#526763" }}
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>

                {accountMenuOpen && (
                  <div className="ec-account-menu" role="menu">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "4px",
                      }}
                    >
                      <span style={{ fontSize: "11px", color: "#526763", fontWeight: 600 }}>
                        Connected account
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAddress}
                        style={{
                          background: "none",
                          border: 0,
                          padding: 0,
                          color: "#135953",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {copiedAddr ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <div
                      className="mono"
                      style={{
                        fontSize: "12px",
                        wordBreak: "break-all",
                        color: "#182f34",
                      }}
                    >
                      {address}
                    </div>

                    <hr />

                    <div style={{ marginBottom: "8px" }}>
                      <span
                        style={{
                          display: "block",
                          fontSize: "11px",
                          color: "#526763",
                          fontWeight: 600,
                        }}
                      >
                        Network
                      </span>
                      <span style={{ fontSize: "13px", color: "#182f34" }}>
                        {isCorrectNetwork ? CHAIN_NAME : "Wrong network"}
                      </span>
                    </div>

                    <div>
                      <span
                        style={{
                          display: "block",
                          fontSize: "11px",
                          color: "#526763",
                          fontWeight: 600,
                        }}
                      >
                        Assigned roles
                      </span>
                      <span style={{ fontSize: "13px", color: "#182f34" }}>
                        {activeRoleLabels.length > 0
                          ? activeRoleLabels.join(", ")
                          : "No assigned roles (read-only)"}
                      </span>
                    </div>

                    <hr />

                    <button
                      type="button"
                      role="menuitem"
                      className="ec-menu-action"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        disconnectWallet();
                      }}
                    >
                      Disconnect wallet
                    </button>
                  </div>
                )}
              </>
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
