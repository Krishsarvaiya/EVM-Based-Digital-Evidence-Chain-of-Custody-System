"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getContract } from "../../lib/blockchain/client";
import { CustodyStatus, EvidenceOnChain } from "../../lib/types";
import { fetchIPFSJSON } from "../../lib/ipfs/client";

interface EvidenceListItem {
  evidence: EvidenceOnChain;
  caseNumber?: string;
}

export default function EvidenceListPage() {
  const router = useRouter();
  const [items, setItems] = useState<EvidenceListItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const loadEvidenceLedger = async () => {
    setLoading(true);
    setError(null);
    try {
      const contract = await getContract(false);
      const ids: string[] = await contract.getAllEvidenceIds();

      const loadedItems: EvidenceListItem[] = [];

      for (let i = ids.length - 1; i >= 0; i--) {
        const id = ids[i];
        const data = await contract.getEvidence(id);
        const onChain: EvidenceOnChain = {
          evidenceId: data.evidenceId,
          encryptedMetadataHash: data.encryptedMetadataHash,
          currentCustodian: data.currentCustodian,
          assignedIO: data.assignedIO,
          status: Number(data.status),
          pendingCustodian: data.pendingCustodian,
          recordCount: Number(data.recordCount),
          createdAt: Number(data.createdAt),
        };

        let caseNumber = "Unknown Case";
        try {
          const metaJson = await fetchIPFSJSON(onChain.encryptedMetadataHash);
          if (metaJson?.caseNumber) {
            caseNumber = metaJson.caseNumber;
          }
        } catch {
          // If metadata fetch fails or offline
        }

        loadedItems.push({
          evidence: onChain,
          caseNumber,
        });
      }

      setItems(loadedItems);
      setLastUpdated(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      );
    } catch (err: any) {
      console.error("Error loading evidence items:", err);
      setError(
        "Could not connect to the smart contract. Ensure your local blockchain node is running."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvidenceLedger();
  }, []);

  const filteredItems = items.filter((item) => {
    const q = searchQuery.toLowerCase().trim();
    const matchId = item.evidence.evidenceId.toLowerCase().includes(q);
    const matchCase = (item.caseNumber || "").toLowerCase().includes(q);
    const matchesSearch = matchId || matchCase;

    if (!matchesSearch) return false;

    if (statusFilter === "ALL") return true;
    if (statusFilter === "CHECKED_IN")
      return item.evidence.status === CustodyStatus.CheckedIn;
    if (statusFilter === "TRANSFER_REQUESTED")
      return item.evidence.status === CustodyStatus.TransferRequested;
    if (statusFilter === "TRANSFER_APPROVED")
      return item.evidence.status === CustodyStatus.TransferApproved;

    return true;
  });

  const truncateAddress = (addr: string) => {
    if (!addr) return "N/A";
    return `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;
  };

  const getStatusBadge = (status: CustodyStatus) => {
    switch (status) {
      case CustodyStatus.CheckedIn:
        return <span className="p g">In custody</span>;
      case CustodyStatus.TransferRequested:
        return <span className="p a">Awaiting approval</span>;
      case CustodyStatus.TransferApproved:
        return <span className="p b">Approved · awaiting receipt</span>;
      default:
        return null;
    }
  };

  const hasActiveFilter = searchQuery.trim().length > 0 || statusFilter !== "ALL";

  return (
    <div>
      <div className="row" style={{ alignItems: "flex-start", marginBottom: "6px" }}>
        <div style={{ flex: "2 1 300px" }}>
          <h1>Evidence ledger</h1>
          <p className="sub ec-sub">Every registered item and where it is now.</p>
        </div>
        <div
          style={{
            flex: "0 0 auto",
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={loadEvidenceLedger}
            disabled={loading}
            className="bt2"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <Link href="/register" className="btn">
            Register evidence
          </Link>
        </div>
      </div>

      <div className="row" style={{ marginBottom: "16px" }}>
        <div className="f" style={{ flex: "3 1 260px", margin: 0 }}>
          <label htmlFor="ledger-search">Search by evidence ID or case number</label>
          <input
            id="ledger-search"
            type="text"
            className="in"
            placeholder="ITEM-1039 or CASE-2026-782"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="f" style={{ flex: "1 1 160px", margin: 0 }}>
          <label htmlFor="ledger-status">Status</label>
          <select
            id="ledger-status"
            className="in"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            <option value="CHECKED_IN">In custody</option>
            <option value="TRANSFER_REQUESTED">Awaiting approval</option>
            <option value="TRANSFER_APPROVED">Approved · awaiting receipt</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="note note-err" style={{ marginBottom: "16px" }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="note">Synchronizing evidence ledger with EVM state…</div>
      ) : items.length === 0 ? (
        <div className="empty">
          <h3>No evidence registered yet</h3>
          <p>Items appear here once an officer registers them.</p>
          <Link href="/register" className="btn">
            Register first item
          </Link>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="empty">
          <h3>
            {searchQuery.trim()
              ? `No records match “${searchQuery.trim()}”`
              : "No records match the selected status"}
          </h3>
          <p>Check the ID, try a case number, or clear the status filter.</p>
          <button
            type="button"
            className="bt2"
            onClick={() => {
              setSearchQuery("");
              setStatusFilter("ALL");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div style={{ overflowX: "auto" }}>
            <table className="tb">
              <thead>
                <tr>
                  <th>Evidence ID</th>
                  <th>Case number</th>
                  <th>Current custodian</th>
                  <th>Assigned IO</th>
                  <th>Handovers</th>
                  <th>Custody status</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const e = item.evidence;
                  return (
                    <tr
                      key={e.evidenceId}
                      className="ec-row-link"
                      onClick={() =>
                        router.push(`/evidence/${encodeURIComponent(e.evidenceId)}`)
                      }
                    >
                      <td>
                        <Link
                          className="mono"
                          href={`/evidence/${encodeURIComponent(e.evidenceId)}`}
                          onClick={(ev) => ev.stopPropagation()}
                        >
                          {e.evidenceId}
                        </Link>
                      </td>
                      <td className="mono">{item.caseNumber}</td>
                      <td className="mono" title={e.currentCustodian}>
                        {truncateAddress(e.currentCustodian)}
                      </td>
                      <td className="mono" title={e.assignedIO}>
                        {truncateAddress(e.assignedIO)}
                      </td>
                      <td className="mono">
                        {e.recordCount} {e.recordCount === 1 ? "record" : "records"}
                      </td>
                      <td>{getStatusBadge(e.status)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p style={{ color: "#4a505a", fontSize: "13px", marginTop: "12px" }}>
            {hasActiveFilter
              ? `${filteredItems.length} of ${items.length} items`
              : `${items.length} ${items.length === 1 ? "item" : "items"}`}
            {lastUpdated ? ` · updated at ${lastUpdated}` : ""}
          </p>
        </>
      )}
    </div>
  );
}
