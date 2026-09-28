"use client";

import React, { useState } from "react";
import { CustodyRecord, CustodyStatus, EvidenceOnChain } from "../../lib/types";
import { getIPFSGatewayUrl } from "../../lib/ipfs/client";
import {
  ShieldCheck,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  User,
  Hash,
  ExternalLink,
  Camera,
  Layers,
  ChevronRight,
  Maximize2,
} from "lucide-react";

interface EvidenceTimelineProps {
  evidence: EvidenceOnChain;
  history: CustodyRecord[];
  caseNumber?: string;
  initialImageCid?: string;
}

export function EvidenceTimeline({
  evidence,
  history,
  caseNumber,
  initialImageCid,
}: EvidenceTimelineProps) {
  const [selectedPhotoModal, setSelectedPhotoModal] = useState<{
    url: string;
    title: string;
    cid: string;
  } | null>(null);

  const formatDate = (timestampSeconds?: number) => {
    if (!timestampSeconds) return "N/A";
    const date = new Date(timestampSeconds * 1000);
    return date.toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const truncateAddress = (addr: string) => {
    if (!addr) return "N/A";
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
  };

  // Resolve initial intake photo vs latest condition photo for visual comparison
  const initialPhotoUrl = initialImageCid
    ? getIPFSGatewayUrl(initialImageCid)
    : history.length > 0
    ? getIPFSGatewayUrl(history[0].ipfsHash)
    : "";

  const latestProofRecord =
    history.length > 1 ? history[history.length - 1] : null;
  const latestProofPhotoUrl = latestProofRecord
    ? getIPFSGatewayUrl(latestProofRecord.ipfsHash)
    : null;

  return (
    <div className="w-full space-y-8">
      {/* Side-by-side Forensic Comparison Banner (if transfers have occurred) */}
      {latestProofPhotoUrl && (
        <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/80 shadow-md">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-400" />
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Forensic Condition Comparison
              </h4>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              Initial Intake vs. Latest Handover Verification
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Initial Intake Photo */}
            <div className="p-3 rounded-lg border border-slate-800 bg-slate-950 flex flex-col items-center">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                1. Initial Intake State
              </span>
              <div className="relative group w-full h-48 rounded bg-slate-900 overflow-hidden flex items-center justify-center">
                <img
                  src={initialPhotoUrl}
                  alt="Initial Evidence State"
                  className="max-h-full max-w-full object-contain cursor-pointer"
                  onClick={() =>
                    setSelectedPhotoModal({
                      url: initialPhotoUrl,
                      title: "Initial Intake Photo",
                      cid: history[0]?.ipfsHash || initialImageCid || "",
                    })
                  }
                />
                <button
                  onClick={() =>
                    setSelectedPhotoModal({
                      url: initialPhotoUrl,
                      title: "Initial Intake Photo",
                      cid: history[0]?.ipfsHash || initialImageCid || "",
                    })
                  }
                  className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                >
                  <Maximize2 className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-2 w-full flex justify-between items-center text-[10px] font-mono text-slate-400">
                <span>By: {truncateAddress(evidence.assignedIO)}</span>
                <span className="text-blue-400">{formatDate(history[0]?.timestamp)}</span>
              </div>
            </div>

            {/* Latest Handover Photo */}
            <div className="p-3 rounded-lg border border-slate-800 bg-slate-950 flex flex-col items-center">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                2. Latest Handover Condition (Handover #{history.length - 1})
              </span>
              <div className="relative group w-full h-48 rounded bg-slate-900 overflow-hidden flex items-center justify-center">
                <img
                  src={latestProofPhotoUrl}
                  alt="Latest Handover Condition"
                  className="max-h-full max-w-full object-contain cursor-pointer"
                  onClick={() =>
                    setSelectedPhotoModal({
                      url: latestProofPhotoUrl,
                      title: `Handover #${history.length - 1} Condition Snapshot`,
                      cid: latestProofRecord?.ipfsHash || "",
                    })
                  }
                />
                <button
                  onClick={() =>
                    setSelectedPhotoModal({
                      url: latestProofPhotoUrl,
                      title: `Handover #${history.length - 1} Condition Snapshot`,
                      cid: latestProofRecord?.ipfsHash || "",
                    })
                  }
                  className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                >
                  <Maximize2 className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-2 w-full flex justify-between items-center text-[10px] font-mono text-slate-400">
                <span>By: {truncateAddress(latestProofRecord?.custodian || "")}</span>
                <span className="text-emerald-400">{formatDate(latestProofRecord?.timestamp)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Audit Timeline Steps */}
      <div className="relative border-l-2 border-slate-800 ml-4 md:ml-6 pl-6 space-y-10">
        {history.map((record, index) => {
          const isInitial = index === 0;
          const photoUrl = getIPFSGatewayUrl(record.ipfsHash);

          return (
            <div key={index} className="relative group">
              {/* Timeline Node Badge */}
              <div
                className={`absolute -left-[35px] top-0 flex h-7 w-7 items-center justify-center rounded-full border-2 bg-slate-950 ${
                  isInitial
                    ? "border-blue-500 text-blue-400"
                    : "border-emerald-500 text-emerald-400"
                }`}
              >
                {isInitial ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
              </div>

              {/* Event Card */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm hover:border-slate-700 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${
                        isInitial
                          ? "bg-blue-950/80 text-blue-300 border border-blue-800/60"
                          : "bg-emerald-950/80 text-emerald-300 border border-emerald-800/60"
                      }`}
                    >
                      {isInitial ? "1. Evidence Registered" : `Custody Handover #${index}`}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      {record.statusNote}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                    <Clock className="h-3.5 w-3.5 text-slate-500" />
                    <span>{formatDate(record.timestamp)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Left Column: Metadata & Addresses */}
                  <div className="md:col-span-2 space-y-3">
                    <div>
                      <span className="text-[10px] uppercase font-mono text-slate-500 block">
                        {isInitial ? "Investigating Officer (Intake Wallet)" : "Receiving Custodian"}
                      </span>
                      <span className="font-mono text-xs text-slate-200 break-all flex items-center gap-1.5 mt-0.5">
                        <User className="h-3.5 w-3.5 text-slate-500" />
                        {record.custodian}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-mono text-slate-500 block">
                        IPFS Content Identifier (CID)
                      </span>
                      <a
                        href={getIPFSGatewayUrl(record.ipfsHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1.5 mt-0.5 break-all group-hover:underline"
                      >
                        <Hash className="h-3.5 w-3.5 text-blue-500" />
                        {record.ipfsHash}
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>

                    <div className="p-2.5 rounded bg-slate-950 border border-slate-800/80">
                      <span className="text-[10px] uppercase font-mono text-slate-400 block mb-1">
                        Chain of Custody Handover Log
                      </span>
                      <p className="text-xs text-slate-300">
                        {record.statusNote || "No remarks filed."}
                      </p>
                    </div>
                  </div>

                  {/* Right Column: Media Thumbnail */}
                  <div className="flex flex-col items-center justify-center p-2 rounded-lg bg-slate-950 border border-slate-800">
                    <span className="text-[10px] font-mono uppercase text-slate-400 mb-2 flex items-center gap-1">
                      <Camera className="h-3 w-3 text-slate-400" />
                      {isInitial ? "Intake Snapshot" : "Proof Snapshot"}
                    </span>

                    <div
                      onClick={() =>
                        setSelectedPhotoModal({
                          url: photoUrl,
                          title: isInitial
                            ? "Initial Evidence Intake Photo"
                            : `Proof of Condition (#${index})`,
                          cid: record.ipfsHash,
                        })
                      }
                      className="w-full h-32 rounded bg-slate-900 overflow-hidden flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
                    >
                      <img
                        src={photoUrl}
                        alt="Evidence Record"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Pending Transfer Indicator (if item is currently in transfer) */}
        {evidence.status === CustodyStatus.TransferRequested && (
          <div className="relative group">
            <div className="absolute -left-[35px] top-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-amber-500 bg-slate-950 text-amber-400">
              <Clock className="h-3.5 w-3.5 animate-pulse" />
            </div>

            <div className="rounded-xl border border-amber-800/60 bg-amber-950/20 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700">
                  Custody Transfer Requested
                </span>
                <span className="text-xs text-amber-400/90 font-mono">Pending IO Approval</span>
              </div>
              <p className="text-xs text-slate-300">
                A formal custody transfer request has been logged by pending custodian:{" "}
                <span className="font-mono text-amber-300 font-semibold">
                  {evidence.pendingCustodian}
                </span>
                . Awaiting cryptographic approval from assigned officer.
              </p>
            </div>
          </div>
        )}

        {evidence.status === CustodyStatus.TransferApproved && (
          <div className="relative group">
            <div className="absolute -left-[35px] top-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-indigo-500 bg-slate-950 text-indigo-400">
              <ArrowRightLeft className="h-3.5 w-3.5 animate-pulse" />
            </div>

            <div className="rounded-xl border border-indigo-800/60 bg-indigo-950/20 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700">
                  Transfer Approved
                </span>
                <span className="text-xs text-indigo-300 font-mono">
                  Awaiting Mandatory Condition Snapshot
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Transfer has been approved. Pending custodian{" "}
                <span className="font-mono text-indigo-300 font-semibold">
                  {evidence.pendingCustodian}
                </span>{" "}
                must now inspect physical seals, capture condition photo, and confirm receipt on-chain.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Image Fullscreen Modal */}
      {selectedPhotoModal && (
        <div
          onClick={() => setSelectedPhotoModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full bg-slate-900 border border-slate-800 rounded-xl overflow-hidden p-4 space-y-3"
          >
            <div className="flex justify-between items-center">
              <div>
                <h4 className="text-sm font-semibold text-white">
                  {selectedPhotoModal.title}
                </h4>
                <p className="text-[11px] font-mono text-slate-400 break-all">
                  CID: {selectedPhotoModal.cid}
                </p>
              </div>
              <button
                onClick={() => setSelectedPhotoModal(null)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800"
              >
                Close
              </button>
            </div>

            <div className="w-full max-h-[70vh] flex items-center justify-center bg-black rounded-lg overflow-hidden">
              <img
                src={selectedPhotoModal.url}
                alt="Enlarged forensic snapshot"
                className="max-h-[70vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
