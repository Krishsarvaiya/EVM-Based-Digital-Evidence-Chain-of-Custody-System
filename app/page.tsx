"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWallet } from "../components/wallet/WalletContext";
import { getContract } from "../lib/blockchain/client";
import { fetchIPFSJSON } from "../lib/ipfs/client";
import { CustodyStatus, EvidenceOnChain } from "../lib/types";

interface OverviewItem {
  evidence: EvidenceOnChain;
  caseNumber?: string;
}

function truncateAddress(addr: string): string {
  if (!addr) return "N/A";
  return `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;
}

function getStatusPill(status: CustodyStatus) {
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
}

export default function HomePage() {
  const router = useRouter();
  const { isConnected, roles, address, connectWallet } = useWallet();
  const [items, setItems] = useState<OverviewItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [todayLabel, setTodayLabel] = useState<string>("");

  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    );
  }, []);

  useEffect(() => {
    let active = true;

    async function loadOverview() {
      setLoading(true);
      setLoadError(null);
      try {
        const contract = await getContract(false);
        const ids: string[] = await contract.getAllEvidenceIds();
        const loaded: OverviewItem[] = [];

        for (let i = ids.length - 1; i >= 0; i--) {
          const data = await contract.getEvidence(ids[i]);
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

          let caseNumber: string | undefined;
          try {
            const meta = await fetchIPFSJSON(onChain.encryptedMetadataHash);
            if (meta?.caseNumber) {
              caseNumber = meta.caseNumber;
            }
          } catch {
            // metadata unavailable
          }

          loaded.push({ evidence: onChain, caseNumber });
        }

        if (active) {
          setItems(loaded);
        }
      } catch (err) {
        console.error("Error loading overview:", err);
        if (active) {
          setLoadError(
            "Unable to read the smart contract. Make sure your local blockchain node is running."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOverview();
    return () => {
      active = false;
    };
  }, [isConnected]);

  const hasAuthorizedRole =
    isConnected &&
    (roles.isAdmin || roles.isOfficer || roles.isCustodian || roles.isAuditor);

  const attentionItems = items.filter(
    (item) =>
      item.evidence.status === CustodyStatus.TransferRequested ||
      item.evidence.status === CustodyStatus.TransferApproved
  );

  const recentItems = items.slice(0, 5);
  const featuredItem = attentionItems[0] || recentItems[0] || null;
  const canRevealFeaturedCase = Boolean(
    hasAuthorizedRole && featuredItem?.caseNumber
  );

  return (
    <div>
      <header className="cover">
        <div>
          <p className="date">{todayLabel || "\u00A0"}</p>
          <h1>Evidence workspace</h1>
          <p className="ec-sub">
            Review custody requests and track evidence through handover.
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link className="btn" href="/evidence">
              Open evidence ledger &nbsp; →
            </Link>
            {!isConnected && (
              <button type="button" onClick={connectWallet} className="bt2">
                Connect wallet
              </button>
            )}
          </div>
        </div>

        <div className="folder" aria-hidden="true">
          <div className="paper">
            <b>Evidence record</b>
            <hr />
            {canRevealFeaturedCase && featuredItem
              ? featuredItem.evidence.evidenceId
              : "Active ledger"}
          </div>
          <div className="pocket">
            <b>Case file</b>
            {canRevealFeaturedCase && featuredItem?.caseNumber ? (
              <span>{featuredItem.caseNumber}</span>
            ) : (
              <span>Case file</span>
            )}
          </div>
        </div>
      </header>

      {loadError && (
        <div className="note note-err" style={{ marginTop: "22px" }}>
          {loadError}
        </div>
      )}

      <h2 className="ec-overview-h2">
        Awaiting attention <small>{loading ? "…" : attentionItems.length}</small>
      </h2>

      {loading ? (
        <div className="note">Checking active custody queue…</div>
      ) : attentionItems.length === 0 ? (
        <div className="empty">
          <h3>No items awaiting attention</h3>
          <p>
            Pending transfer requests and approved handovers awaiting condition
            photographs appear here.
          </p>
        </div>
      ) : (
        <div>
          {attentionItems.map((item) => {
            const e = item.evidence;
            const isRequested = e.status === CustodyStatus.TransferRequested;
            const href = isRequested
              ? "/transfer?tab=pending"
              : `/receive?id=${encodeURIComponent(e.evidenceId)}`;

            return (
              <Link key={e.evidenceId} className="li" href={href}>
                <span>
                  <b className="mono">{e.evidenceId}</b>
                  {item.caseNumber ? ` · ${item.caseNumber}` : ""}
                  <br />
                  <small>
                    {isRequested
                      ? `${truncateAddress(e.pendingCustodian)} requested custody. Needs officer authorization.`
                      : `Approved handover to ${truncateAddress(e.pendingCustodian)}. Receiving custodian must photograph the item.`}
                  </small>
                </span>
                {getStatusPill(e.status)}
              </Link>
            );
          })}
        </div>
      )}

      <h2 className="ec-overview-h2">
        Evidence register <Link href="/evidence">View ledger →</Link>
      </h2>

      {loading ? (
        <div className="note">Loading registered items…</div>
      ) : recentItems.length === 0 ? (
        <div className="empty">
          <h3>No evidence registered yet</h3>
          <p>Items appear here once an officer registers them.</p>
          <Link className="btn" href="/register">
            Register first item
          </Link>
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="tb">
            <thead>
              <tr>
                <th>Evidence ID</th>
                <th>Case number</th>
                <th>Current custodian</th>
                <th>Custody status</th>
              </tr>
            </thead>
            <tbody>
              {recentItems.map((item) => {
                const e = item.evidence;
                const isSelf =
                  address &&
                  address.toLowerCase() === e.currentCustodian.toLowerCase();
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
                    <td className="mono">{item.caseNumber || "—"}</td>
                    <td className="mono">
                      {truncateAddress(e.currentCustodian)}
                      {isSelf ? " (You)" : ""}
                    </td>
                    <td>{getStatusPill(e.status)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
