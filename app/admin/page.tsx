"use client";

import React, { useState, useEffect } from "react";
import { useWallet } from "../../components/wallet/WalletContext";
import {
  getContract,
  getContractAddress,
  OFFICER_ROLE,
  CUSTODIAN_ROLE,
  AUDITOR_ROLE,
  DEFAULT_ADMIN_ROLE,
  fetchUserRoles,
  parseBlockchainError,
} from "../../lib/blockchain/client";
import { TransactionModal } from "../../components/TransactionModal";
import { TxStatus, UserRoles } from "../../lib/types";

type RoleKey = "OFFICER" | "CUSTODIAN" | "AUDITOR" | "ADMIN";

const ROLE_ROWS: Array<{
  key: RoleKey;
  label: string;
  constantName: string;
  roleBytes: string;
  field: keyof Pick<
    UserRoles,
    "isOfficer" | "isCustodian" | "isAuditor" | "isAdmin"
  >;
}> = [
  {
    key: "OFFICER",
    label: "Investigating officer",
    constantName: "OFFICER_ROLE",
    roleBytes: OFFICER_ROLE,
    field: "isOfficer",
  },
  {
    key: "CUSTODIAN",
    label: "Receiving custodian",
    constantName: "CUSTODIAN_ROLE",
    roleBytes: CUSTODIAN_ROLE,
    field: "isCustodian",
  },
  {
    key: "AUDITOR",
    label: "Court auditor",
    constantName: "AUDITOR_ROLE",
    roleBytes: AUDITOR_ROLE,
    field: "isAuditor",
  },
  {
    key: "ADMIN",
    label: "Administrator",
    constantName: "DEFAULT_ADMIN_ROLE",
    roleBytes: DEFAULT_ADMIN_ROLE,
    field: "isAdmin",
  },
];

export default function AdminConsolePage() {
  const { isConnected, roles, address, refreshRoles } = useWallet();

  const [targetAddress, setTargetAddress] = useState<string>("");
  const [inspectedRoles, setInspectedRoles] = useState<UserRoles | null>(null);
  const [inspecting, setInspecting] = useState<boolean>(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"contract" | "wallet" | null>(
    null
  );

  const [txStatus, setTxStatus] = useState<TxStatus>({
    step: "idle",
    message: "",
  });

  const contractAddress = getContractAddress();

  const truncateAddress = (addr: string) => {
    if (!addr) return "N/A";
    return `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;
  };

  const inspectAddress = async (addr: string) => {
    const trimmed = addr.trim();
    if (!trimmed) return;
    setInspecting(true);
    setInspectError(null);
    try {
      const r = await fetchUserRoles(trimmed);
      if (!r.rawAddress) {
        setInspectError("Enter a valid 0x Ethereum wallet address.");
        setInspectedRoles(null);
      } else {
        setInspectedRoles(r);
      }
    } catch (err) {
      console.error("Inspection error:", err);
      setInspectError("Could not query roles for this address.");
    } finally {
      setInspecting(false);
    }
  };

  useEffect(() => {
    if (address && !targetAddress) {
      setTargetAddress(address);
      inspectAddress(address);
    }
  }, [address]);

  const handleCopy = async (value: string, which: "contract" | "wallet") => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(which);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      window.prompt("Copy address", value);
    }
  };

  const handleInspectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    inspectAddress(targetAddress);
  };

  const handleGrantRole = async (row: (typeof ROLE_ROWS)[number]) => {
    const target = (inspectedRoles?.rawAddress || targetAddress).trim();
    if (!target) {
      alert("Please enter a valid wallet address.");
      return;
    }

    try {
      setTxStatus({
        step: "waiting_wallet",
        message: `Granting ${row.constantName} to ${target}...`,
      });

      const contract = await getContract(true);
      const tx = await contract.grantRole(row.roleBytes, target);

      setTxStatus({
        step: "confirming",
        message: "Confirming role grant on blockchain...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: `Granted ${row.label} (${row.constantName}) to ${truncateAddress(target)}.`,
        txHash: receipt.hash,
      });

      await inspectAddress(target);
      await refreshRoles();
    } catch (err: any) {
      console.error("Grant role error:", err);
      setTxStatus({
        step: "error",
        message: "Role assignment failed",
        error: parseBlockchainError(err),
      });
    }
  };

  const handleRevokeRole = async (row: (typeof ROLE_ROWS)[number]) => {
    const target = (inspectedRoles?.rawAddress || targetAddress).trim();
    if (!target) {
      alert("Please enter a valid wallet address.");
      return;
    }

    const confirmed = window.confirm(
      `Revoke ${row.label} (${row.constantName}) from ${target}?`
    );
    if (!confirmed) return;

    try {
      setTxStatus({
        step: "waiting_wallet",
        message: `Revoking ${row.constantName} from ${target}...`,
      });

      const contract = await getContract(true);
      const tx = await contract.revokeRole(row.roleBytes, target);

      setTxStatus({
        step: "confirming",
        message: "Confirming role revocation on blockchain...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: `Revoked ${row.label} (${row.constantName}) from ${truncateAddress(target)}.`,
        txHash: receipt.hash,
      });

      await inspectAddress(target);
      await refreshRoles();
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
    <div>
      <div className="row" style={{ alignItems: "flex-start", marginBottom: "6px" }}>
        <div style={{ flex: "2 1 300px" }}>
          <h1>Admin console</h1>
          <p className="ec-sub">Manage who can do what. Administrator only.</p>
        </div>
      </div>

      {isConnected && !roles.isAdmin && (
        <div className="note note-warn" style={{ marginBottom: "18px" }}>
          Connected wallet does not hold <span className="mono">DEFAULT_ADMIN_ROLE</span>.
          Role grants and revocations require an Administrator wallet.
        </div>
      )}

      <div className="cols">
        <div>
          <small style={{ color: "#526763" }}>Contract address</small>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
              marginTop: "4px",
            }}
          >
            <span className="mono" title={contractAddress}>
              {truncateAddress(contractAddress)}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(contractAddress, "contract")}
              className="bt2 bt2-compact"
            >
              {copiedField === "contract" ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <div>
          <small style={{ color: "#526763" }}>Connected wallet</small>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
              marginTop: "4px",
            }}
          >
            <span className="mono" title={address || undefined}>
              {address ? truncateAddress(address) : "Disconnected"}
            </span>
            {address && (
              <button
                type="button"
                onClick={() => handleCopy(address, "wallet")}
                className="bt2 bt2-compact"
              >
                {copiedField === "wallet" ? "Copied" : "Copy"}
              </button>
            )}
          </div>
        </div>
      </div>

      <h2>Wallet roles</h2>

      <form onSubmit={handleInspectSubmit} className="row">
        <div className="f" style={{ flex: "3 1 260px", margin: 0 }}>
          <label htmlFor="admin-wallet-input">Target wallet address</label>
          <input
            id="admin-wallet-input"
            type="text"
            className="in mono"
            placeholder="0x..."
            value={targetAddress}
            onChange={(e) => setTargetAddress(e.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={inspecting}
          className="btn"
          style={{ flex: "0 0 auto" }}
        >
          {inspecting ? "Inspecting…" : "Inspect wallet"}
        </button>
      </form>

      {inspectError && (
        <div className="note note-err" style={{ marginTop: "14px" }}>
          {inspectError}
        </div>
      )}

      {inspectedRoles && (
        <div style={{ marginTop: "14px" }}>
          <p style={{ fontSize: "13px", color: "#526763", margin: "0 0 10px" }}>
            Inspecting:{" "}
            <span className="mono" style={{ color: "#182f34", wordBreak: "break-all" }}>
              {inspectedRoles.rawAddress}
            </span>
          </p>

          <div style={{ overflowX: "auto" }}>
            <table className="tb">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Held</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {ROLE_ROWS.map((row) => {
                  const held = inspectedRoles[row.field];
                  return (
                    <tr key={row.key}>
                      <td>
                        <div>{row.label}</div>
                        <small className="mono" style={{ color: "#526763", fontSize: "11px" }}>
                          {row.constantName}
                        </small>
                      </td>
                      <td>
                        <span className={held ? "p g" : "p a"}>
                          {held ? "Held" : "Not held"}
                        </span>
                      </td>
                      <td>
                        {held ? (
                          <button
                            type="button"
                            onClick={() => handleRevokeRole(row)}
                            disabled={!roles.isAdmin}
                            className="bt2"
                          >
                            Revoke
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleGrantRole(row)}
                            disabled={!roles.isAdmin}
                            className="bt2"
                          >
                            Grant
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TransactionModal
        status={txStatus}
        title="Admin role transaction"
        onClose={() => setTxStatus({ step: "idle", message: "" })}
      />
    </div>
  );
}
