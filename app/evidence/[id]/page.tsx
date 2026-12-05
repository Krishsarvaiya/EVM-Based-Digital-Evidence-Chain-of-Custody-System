"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getContract } from "../../../lib/blockchain/client";
import {
  CustodyRecord,
  CustodyStatus,
  EvidenceOnChain,
  SensitiveDetails,
} from "../../../lib/types";
import { fetchIPFSJSON, getIPFSGatewayUrl } from "../../../lib/ipfs/client";
import { decryptMetadata } from "../../../lib/encryption/crypto";
import { EvidenceTimeline } from "../../../components/timeline/EvidenceTimeline";
import { IntegrityChecker } from "../../../components/evidence/IntegrityChecker";

export default function EvidenceDetailPage() {
  const params = useParams();
  const rawId = params?.id as string;
  const evidenceId = decodeURIComponent(rawId || "");

  const [evidence, setEvidence] = useState<EvidenceOnChain | null>(null);
  const [history, setHistory] = useState<CustodyRecord[]>([]);
  const [rawMetadata, setRawMetadata] = useState<any>(null);
  const [decryptedDetails, setDecryptedDetails] =
    useState<SensitiveDetails | null>(null);
  const [decryptionKey, setDecryptionKey] = useState<string>("");
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvidenceData = async () => {
    if (!evidenceId) return;
    setLoading(true);
    setError(null);
    try {
      const contract = await getContract(false);
      const data = await contract.getEvidence(evidenceId);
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

      const histData = await contract.getCustodyHistory(evidenceId);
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
      } catch (ipfsErr) {
        console.warn("Could not fetch IPFS metadata JSON:", ipfsErr);
      }
    } catch (err: any) {
      console.error("Error loading evidence details:", err);
      setError(
        "Evidence item not found on blockchain or contract connection failed."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvidenceData();
  }, [evidenceId]);

  const handleManualDecrypt = (e: React.FormEvent) => {
    e.preventDefault();
    setDecryptError(null);
    if (!rawMetadata?.encryptedDetails) {
      setDecryptError("No encrypted metadata found in IPFS document.");
      return;
    }
    try {
      const dec = decryptMetadata(rawMetadata.encryptedDetails, decryptionKey);
      setDecryptedDetails(dec);
    } catch (err: any) {
      setDecryptError(
        err.message || "Decryption failed. Invalid secret passphrase."
      );
    }
  };

  const formatDate = (timestampSeconds?: number) => {
    if (!timestampSeconds) return "N/A";
    return new Date(timestampSeconds * 1000).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusPill = (status: CustodyStatus) => {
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

  if (loading) {
    return (
      <div className="note">
        Querying EVM smart contract and IPFS content identifiers…
      </div>
    );
  }

  if (error || !evidence) {
    return (
      <div className="empty">
        <h3>Evidence record not found</h3>
        <p>
          {error ||
            "The requested Evidence ID does not exist on the smart contract registry."}
        </p>
        <Link href="/evidence" className="btn">
          Back to evidence ledger
        </Link>
      </div>
    );
  }

  const zeroAddr = "0x0000000000000000000000000000000000000000";

  return (
    <div>
      <div style={{ marginBottom: "14px" }}>
        <Link href="/evidence" style={{ fontSize: "13px", fontWeight: 600 }}>
          ← Back to evidence ledger
        </Link>
      </div>

      <div className="row" style={{ alignItems: "flex-start", marginBottom: "16px" }}>
        <div style={{ flex: "2 1 300px" }}>
          <h1 className="mono" style={{ fontFamily: "Georgia, serif" }}>
            {evidence.evidenceId}
          </h1>
          <p className="ec-sub" style={{ marginBottom: "8px" }}>
            Case number:{" "}
            <span className="mono">{rawMetadata?.caseNumber || "Unassigned"}</span>{" "}
            · Registered {formatDate(evidence.createdAt)} ·{" "}
            {getStatusPill(evidence.status)}
          </p>
        </div>

        <div
          style={{
            flex: "0 0 auto",
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <Link
            href={`/transfer?id=${encodeURIComponent(evidence.evidenceId)}`}
            className="bt2"
          >
            Transfer custody
          </Link>

          {evidence.status === CustodyStatus.TransferApproved && (
            <Link
              href={`/receive?id=${encodeURIComponent(evidence.evidenceId)}`}
              className="btn"
            >
              Confirm receipt
            </Link>
          )}
        </div>
      </div>

      {/* On-chain summary */}
      <div
        className="row"
        style={{
          border: "1px solid #d8e2df",
          padding: "14px",
          borderRadius: "4px",
          marginBottom: "20px",
          alignItems: "flex-start",
        }}
      >
        <div>
          <small style={{ color: "#526763" }}>Current custodian</small>
          <div className="mono" style={{ wordBreak: "break-all", marginTop: "2px" }}>
            {evidence.currentCustodian}
          </div>
        </div>
        <div>
          <small style={{ color: "#526763" }}>Investigating officer</small>
          <div className="mono" style={{ wordBreak: "break-all", marginTop: "2px" }}>
            {evidence.assignedIO}
          </div>
        </div>
        {evidence.pendingCustodian !== zeroAddr && (
          <div>
            <small style={{ color: "#8a5300" }}>Pending custodian</small>
            <div className="mono" style={{ wordBreak: "break-all", marginTop: "2px" }}>
              {evidence.pendingCustodian}
            </div>
          </div>
        )}
      </div>

      {/* Encrypted metadata section */}
      <h2 className="ec-h2-clean">Encrypted metadata</h2>
      <div
        style={{
          border: "1px solid #d8e2df",
          borderRadius: "4px",
          padding: "16px",
          marginBottom: "20px",
        }}
      >
        {decryptedDetails ? (
          <div>
            <div
              className="note"
              style={{
                marginBottom: "16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div>
                <span className="p g" style={{ marginRight: "8px" }}>
                  Decrypted in browser
                </span>
                <span>Plaintext stays in memory and is never broadcast.</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDecryptedDetails(null);
                  setDecryptionKey("");
                }}
                className="bt2 bt2-compact"
              >
                Lock metadata
              </button>
            </div>

            <div className="cols">
              <div>
                <small style={{ color: "#526763" }}>Category</small>
                <p style={{ margin: "2px 0 12px" }}>
                  {decryptedDetails.evidenceCategory}
                </p>

                <small style={{ color: "#526763" }}>Collection location</small>
                <p style={{ margin: "2px 0 12px" }}>
                  {decryptedDetails.incidentLocation}
                </p>

                <small style={{ color: "#526763" }}>Item description</small>
                <p style={{ margin: "2px 0 12px" }}>
                  {decryptedDetails.description}
                </p>
              </div>

              <div>
                <small style={{ color: "#526763" }}>Tamper seal identifier</small>
                <p className="mono" style={{ margin: "2px 0 12px" }}>
                  {decryptedDetails.tamperSealNumber || "—"}
                </p>

                <small style={{ color: "#526763" }}>
                  Collecting officer &amp; badge
                </small>
                <p style={{ margin: "2px 0 12px" }}>
                  {decryptedDetails.collectingOfficerName} (
                  <span className="mono">{decryptedDetails.badgeNumber}</span>)
                </p>

                <small style={{ color: "#526763" }}>Case notes</small>
                <p style={{ margin: "2px 0 12px" }}>
                  {decryptedDetails.caseNotes || "—"}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div className="note" style={{ marginBottom: "14px" }}>
              Confidential details (incident location, officer identity, and
              case notes) are AES-256 encrypted. Enter the item passphrase to
              decrypt locally.
            </div>

            <form
              onSubmit={handleManualDecrypt}
              className="row"
              style={{ alignItems: "flex-end" }}
            >
              <div className="f" style={{ flex: "3 1 240px", margin: 0 }}>
                <label htmlFor="decrypt-pass">Encryption passphrase</label>
                <input
                  id="decrypt-pass"
                  type="password"
                  className="in mono"
                  placeholder="Enter item passphrase…"
                  value={decryptionKey}
                  onChange={(e) => setDecryptionKey(e.target.value)}
                />
              </div>
              <button type="submit" className="btn" style={{ flex: "0 0 auto" }}>
                Decrypt details
              </button>
            </form>

            {decryptError && (
              <div className="note note-err" style={{ marginTop: "12px" }}>
                {decryptError}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Integrity Verification */}
      <h2>Integrity verification</h2>
      <IntegrityChecker
        evidenceId={evidence.evidenceId}
        expectedMetadataCid={evidence.encryptedMetadataHash}
        expectedImageCid={history[0]?.ipfsHash}
        expectedImageHash={rawMetadata?.initialImageHash}
      />

      {/* Custody Timeline + Photo Comparison */}
      <EvidenceTimeline
        evidence={evidence}
        history={history}
        caseNumber={rawMetadata?.caseNumber}
        initialImageCid={rawMetadata?.initialImageCid}
      />

      <details className="ec-details">
        <summary>Technical details</summary>
        <p className="mono" style={{ wordBreak: "break-all", marginTop: "10px" }}>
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
          Handover records: {history.length}
        </p>
      </details>
    </div>
  );
}
