"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { getContract } from "../../lib/blockchain/client";
import { CustodyRecord, CustodyStatus, EvidenceOnChain } from "../../lib/types";
import { fetchIPFSJSON, getIPFSGatewayUrl } from "../../lib/ipfs/client";
import { EvidenceTimeline } from "../../components/timeline/EvidenceTimeline";
import { IntegrityChecker } from "../../components/evidence/IntegrityChecker";

export default function AuditorPortalPage() {
  const [evidenceIdInput, setEvidenceIdInput] = useState<string>("");
  const [activeEvidenceId, setActiveEvidenceId] = useState<string>("");
  const [allEvidenceIds, setAllEvidenceIds] = useState<string[]>([]);
  const [evidence, setEvidence] = useState<EvidenceOnChain | null>(null);
  const [history, setHistory] = useState<CustodyRecord[]>([]);
  const [rawMetadata, setRawMetadata] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadEvidence = async (id: string) => {
    if (!id.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const contract = await getContract(false);
      const data = await contract.getEvidence(id.trim());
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
      setEvidence(onChain);

      const histData = await contract.getCustodyHistory(id.trim());
      const formattedHistory: CustodyRecord[] = histData.map((h: any) => ({
        custodian: h.custodian,
        ipfsHash: h.ipfsHash,
        timestamp: Number(h.timestamp),
        statusNote: h.statusNote,
      }));
      setHistory(formattedHistory);

      try {
        const meta = await fetchIPFSJSON(onChain.encryptedMetadataHash);
        setRawMetadata(meta);
      } catch (mErr) {
        console.warn("Could not fetch metadata:", mErr);
        setRawMetadata(null);
      }
    } catch (err: any) {
      console.error("Auditor lookup failed:", err);
      setError("Evidence ID not found on smart contract.");
      setEvidence(null);
      setHistory([]);
      setRawMetadata(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function loadAllIds() {
      try {
        const contract = await getContract(false);
        const ids: string[] = await contract.getAllEvidenceIds();
        const newestFirst = [...ids].reverse();
        setAllEvidenceIds(newestFirst);
        if (newestFirst.length > 0 && !activeEvidenceId) {
          setEvidenceIdInput(newestFirst[0]);
          setActiveEvidenceId(newestFirst[0]);
          loadEvidence(newestFirst[0]);
        }
      } catch {
        // contract not available
      }
    }
    loadAllIds();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (evidenceIdInput.trim()) {
      setActiveEvidenceId(evidenceIdInput.trim());
      loadEvidence(evidenceIdInput.trim());
    }
  };

  const truncateAddress = (addr: string) => {
    if (!addr) return "N/A";
    return `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;
  };

  const getStatusPill = (status: CustodyStatus) => {
    switch (status) {
      case CustodyStatus.CheckedIn:
        return <span className="p g">Custody confirmed</span>;
      case CustodyStatus.TransferRequested:
        return <span className="p a">Awaiting approval</span>;
      case CustodyStatus.TransferApproved:
        return <span className="p b">Approved · awaiting receipt</span>;
      default:
        return null;
    }
  };

  return (
    <div>
      <div className="row" style={{ alignItems: "flex-start", marginBottom: "6px" }}>
        <div style={{ flex: "2 1 300px" }}>
          <h1>Audit &amp; verify</h1>
          <p className="ec-sub">Read-only record of an item’s custody.</p>
        </div>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="row"
        style={{ marginBottom: "14px" }}
      >
        <div className="f" style={{ flex: "3 1 260px", margin: 0 }}>
          <label htmlFor="audit-id">Exact evidence ID</label>
          <input
            id="audit-id"
            type="text"
            className="in mono"
            placeholder="Enter exact Evidence ID (e.g. ITEM-1039)..."
            value={evidenceIdInput}
            onChange={(e) => setEvidenceIdInput(e.target.value)}
          />
        </div>
        <button type="submit" className="btn" style={{ flex: "0 0 auto" }}>
          Look up
        </button>
      </form>

      {allEvidenceIds.length > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
            marginBottom: "22px",
            fontSize: "13px",
          }}
        >
          <span style={{ color: "#526763" }}>Recent items:</span>
          {allEvidenceIds.slice(0, 6).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setEvidenceIdInput(id);
                setActiveEvidenceId(id);
                loadEvidence(id);
              }}
              className="bt2 bt2-compact mono"
              style={
                activeEvidenceId === id
                  ? {
                      background: "#deebe5",
                      borderColor: "#287765",
                      color: "#114a43",
                      fontWeight: 600,
                    }
                  : undefined
              }
            >
              {id}
            </button>
          ))}
        </div>
      )}

      {loading && (
        <div className="note">Executing forensic blockchain query…</div>
      )}

      {error && <div className="note note-err">{error}</div>}

      {!loading && !error && !evidence && allEvidenceIds.length === 0 && (
        <div className="empty">
          <h3>No evidence records available to audit</h3>
          <p>
            Enter an exact Evidence ID above or register an item on the ledger
            first.
          </p>
        </div>
      )}

      {evidence && !loading && (
        <div>
          <h2 className="ec-h2-clean">Evidence summary</h2>
          <p style={{ margin: "0 0 14px" }}>
            <b className="mono">{evidence.evidenceId}</b>
            {rawMetadata?.caseNumber && (
              <>
                {" "}
                · <span className="mono">{rawMetadata.caseNumber}</span>
              </>
            )}{" "}
            ·{" "}
            <Link href={`/evidence/${encodeURIComponent(evidence.evidenceId)}`}>
              Open full record →
            </Link>
            <br />
            Current custodian:{" "}
            <span className="mono" title={evidence.currentCustodian}>
              {truncateAddress(evidence.currentCustodian)}
            </span>{" "}
            · {getStatusPill(evidence.status)}
          </p>

          <IntegrityChecker
            evidenceId={evidence.evidenceId}
            expectedMetadataCid={evidence.encryptedMetadataHash}
            expectedImageCid={history[0]?.ipfsHash}
            expectedImageHash={rawMetadata?.initialImageHash}
          />

          <EvidenceTimeline
            evidence={evidence}
            history={history}
            caseNumber={rawMetadata?.caseNumber}
            initialImageCid={rawMetadata?.initialImageCid}
          />

          <details className="ec-details">
            <summary>Technical details</summary>
            <p
              className="mono"
              style={{ wordBreak: "break-all", marginTop: "10px" }}
            >
              SHA-256 {rawMetadata?.initialImageHash || "Unavailable"}
              <br />
              Metadata IPFS{" "}
              <a
                href={getIPFSGatewayUrl(evidence.encryptedMetadataHash)}
                target="_blank"
                rel="noreferrer"
              >
                {evidence.encryptedMetadataHash}
              </a>
              <br />
              Intake image IPFS{" "}
              {history[0]?.ipfsHash ? (
                <a
                  href={getIPFSGatewayUrl(history[0].ipfsHash)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {history[0].ipfsHash}
                </a>
              ) : (
                "N/A"
              )}
              <br />
              Assigned IO {evidence.assignedIO}
              <br />
              Current custodian {evidence.currentCustodian}
            </p>
          </details>
        </div>
      )}
    </div>
  );
}
