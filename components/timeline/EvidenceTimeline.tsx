"use client";

import React, { useState } from "react";
import { CustodyRecord, CustodyStatus, EvidenceOnChain } from "../../lib/types";
import { getIPFSGatewayUrl } from "../../lib/ipfs/client";

interface EvidenceTimelineProps {
  evidence: EvidenceOnChain;
  history: CustodyRecord[];
  caseNumber?: string;
  initialImageCid?: string;
}

function CameraOutlineSvg() {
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
      <path d="M3 8h4l2-3h6l2 3h4v12H3z M15.5 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0" />
    </svg>
  );
}

export function EvidenceTimeline({
  evidence,
  history,
  initialImageCid,
}: EvidenceTimelineProps) {
  const [selectedPhotoModal, setSelectedPhotoModal] = useState<{
    url: string;
    title: string;
    cid: string;
  } | null>(null);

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

  const truncateAddress = (addr: string) => {
    if (!addr) return "N/A";
    return `${addr.substring(0, 6)}…${addr.substring(addr.length - 4)}`;
  };

  const initialPhotoCid = initialImageCid || history[0]?.ipfsHash || "";
  const initialPhotoUrl = initialPhotoCid
    ? getIPFSGatewayUrl(initialPhotoCid)
    : "";

  const latestProofRecord =
    history.length > 1 ? history[history.length - 1] : null;
  const latestProofPhotoUrl = latestProofRecord
    ? getIPFSGatewayUrl(latestProofRecord.ipfsHash)
    : null;

  return (
    <div>
      <h2>Custody history</h2>

      {history.length === 0 ? (
        <div className="empty">
          <h3>No custody events recorded</h3>
          <p>On-chain custody events will appear here once logged.</p>
        </div>
      ) : (
        <div>
          {history.map((record, index) => {
            const isInitial = index === 0;
            const photoUrl = getIPFSGatewayUrl(record.ipfsHash);

            return (
              <div key={index} className="ev">
                <b>
                  {isInitial
                    ? "Registered"
                    : `Receipt confirmed with condition photo (handover #${index})`}
                </b>
                <small>
                  <span className="mono" title={record.custodian}>
                    {truncateAddress(record.custodian)}
                  </span>{" "}
                  · {formatDate(record.timestamp)}
                </small>
                {record.statusNote && (
                  <small style={{ color: "#182f34", marginTop: "3px" }}>
                    {record.statusNote}
                  </small>
                )}
                <small style={{ marginTop: "4px" }}>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPhotoModal({
                        url: photoUrl,
                        title: isInitial
                          ? "Intake photograph"
                          : `Condition photograph (handover #${index})`,
                        cid: record.ipfsHash,
                      })
                    }
                    style={{
                      background: "none",
                      border: 0,
                      padding: 0,
                      color: "#135953",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      textDecoration: "underline",
                      textUnderlineOffset: "3px",
                    }}
                  >
                    View photograph
                  </button>{" "}
                  ·{" "}
                  <a
                    href={photoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mono"
                    style={{ fontSize: "12px" }}
                    title={record.ipfsHash}
                  >
                    {truncateAddress(record.ipfsHash)}
                  </a>
                </small>
              </div>
            );
          })}

          {evidence.status === CustodyStatus.TransferRequested && (
            <div className="ev">
              <b>
                Custody requested{" "}
                <span className="p a" style={{ marginLeft: "6px" }}>
                  Awaiting approval
                </span>
              </b>
              <small>
                Requested by{" "}
                <span className="mono" title={evidence.pendingCustodian}>
                  {truncateAddress(evidence.pendingCustodian)}
                </span>{" "}
                · awaiting authorization from assigned investigating officer
              </small>
            </div>
          )}

          {evidence.status === CustodyStatus.TransferApproved && (
            <div className="ev">
              <b>
                Request approved{" "}
                <span className="p b" style={{ marginLeft: "6px" }}>
                  Approved · awaiting receipt
                </span>
              </b>
              <small>
                Receiving custodian{" "}
                <span className="mono" title={evidence.pendingCustodian}>
                  {truncateAddress(evidence.pendingCustodian)}
                </span>{" "}
                must capture a condition photograph and confirm receipt.
              </small>
            </div>
          )}
        </div>
      )}

      <h2>Photographic comparison</h2>
      <div className="cols">
        <div>
          <b style={{ display: "block", marginBottom: "6px" }}>At intake</b>
          <div className="ph">
            {initialPhotoUrl ? (
              <>
                <img
                  src={initialPhotoUrl}
                  alt="Intake photograph"
                  onClick={() =>
                    setSelectedPhotoModal({
                      url: initialPhotoUrl,
                      title: "Intake photograph",
                      cid: initialPhotoCid,
                    })
                  }
                  style={{
                    maxWidth: "100%",
                    maxHeight: "220px",
                    objectFit: "contain",
                    cursor: "pointer",
                    borderRadius: "4px",
                  }}
                />
                <span className="mono" style={{ fontSize: "12px" }}>
                  {truncateAddress(evidence.assignedIO)} ·{" "}
                  {formatDate(history[0]?.timestamp)}
                </span>
              </>
            ) : (
              <>
                <CameraOutlineSvg />
                <span>No intake photograph recorded</span>
              </>
            )}
          </div>
        </div>

        <div>
          <b style={{ display: "block", marginBottom: "6px" }}>
            At latest receipt
          </b>
          <div className="ph">
            {latestProofPhotoUrl && latestProofRecord ? (
              <>
                <img
                  src={latestProofPhotoUrl}
                  alt="Latest condition photograph"
                  onClick={() =>
                    setSelectedPhotoModal({
                      url: latestProofPhotoUrl,
                      title: `Condition photograph (handover #${history.length - 1})`,
                      cid: latestProofRecord.ipfsHash,
                    })
                  }
                  style={{
                    maxWidth: "100%",
                    maxHeight: "220px",
                    objectFit: "contain",
                    cursor: "pointer",
                    borderRadius: "4px",
                  }}
                />
                <span className="mono" style={{ fontSize: "12px" }}>
                  {truncateAddress(latestProofRecord.custodian)} ·{" "}
                  {formatDate(latestProofRecord.timestamp)}
                </span>
              </>
            ) : (
              <>
                <CameraOutlineSvg />
                <span>No handover receipt recorded yet</span>
              </>
            )}
          </div>
        </div>
      </div>

      {selectedPhotoModal && (
        <div
          onClick={() => setSelectedPhotoModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(24, 47, 52, 0.72)" }}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-white p-5"
            style={{
              border: "1px solid #d8e2df",
              borderRadius: "8px",
              boxShadow: "0 16px 40px rgba(0, 0, 0, 0.25)",
            }}
          >
            <div
              className="flex items-start justify-between gap-4"
              style={{ marginBottom: "12px" }}
            >
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: "block", fontSize: "16px" }}>
                  {selectedPhotoModal.title}
                </strong>
                <span
                  className="mono"
                  style={{
                    fontSize: "12px",
                    color: "#526763",
                    wordBreak: "break-all",
                  }}
                >
                  IPFS CID: {selectedPhotoModal.cid}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPhotoModal(null)}
                className="bt2 bt2-compact"
              >
                Close
              </button>
            </div>

            <div
              className="flex items-center justify-center"
              style={{
                background: "#f4f6f3",
                border: "1px solid #d8e2df",
                borderRadius: "4px",
                padding: "12px",
                maxHeight: "70vh",
              }}
            >
              <img
                src={selectedPhotoModal.url}
                alt={selectedPhotoModal.title}
                style={{ maxHeight: "65vh", maxWidth: "100%", objectFit: "contain" }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
