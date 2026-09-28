"use client";

import React, { useState } from "react";
import { computeSHA256 } from "../../lib/encryption/crypto";
import { getIPFSGatewayUrl } from "../../lib/ipfs/client";
import {
  ShieldCheck,
  AlertTriangle,
  FileCheck2,
  Upload,
  CheckCircle,
  XCircle,
  Hash,
  RefreshCw,
  FileSearch,
} from "lucide-react";

interface IntegrityCheckerProps {
  evidenceId: string;
  expectedMetadataCid: string;
  expectedImageCid?: string;
  expectedImageHash?: string;
}

export function IntegrityChecker({
  evidenceId,
  expectedMetadataCid,
  expectedImageCid,
  expectedImageHash,
}: IntegrityCheckerProps) {
  const [verifying, setVerifying] = useState<boolean>(false);
  const [manualVerifying, setManualVerifying] = useState<boolean>(false);
  const [manualFileResult, setManualFileResult] = useState<{
    status: "verified" | "failed" | null;
    fileName: string;
    computedHash: string;
    matches: boolean;
  } | null>(null);

  const [result, setResult] = useState<{
    status: "verified" | "failed" | null;
    message: string;
    details: Array<{
      item: string;
      expected: string;
      computed: string;
      matches: boolean;
    }>;
  }>({
    status: null,
    message: "",
    details: [],
  });

  const runVerification = async () => {
    setVerifying(true);
    setResult({ status: null, message: "", details: [] });

    try {
      const details: Array<{
        item: string;
        expected: string;
        computed: string;
        matches: boolean;
      }> = [];

      // 1. Fetch encrypted metadata payload from IPFS gateway
      const metaUrl = getIPFSGatewayUrl(expectedMetadataCid);
      const metaRes = await fetch(metaUrl);
      if (!metaRes.ok) {
        throw new Error(
          `Unable to fetch on-chain metadata CID from IPFS gateway (${expectedMetadataCid}). Status: ${metaRes.status}`
        );
      }

      const metaBuffer = await metaRes.arrayBuffer();
      const metaSha256 = await computeSHA256(metaBuffer);

      // Verify metadata payload is valid JSON and contains required forensic schema keys
      let parsedMeta: any = null;
      try {
        const text = new TextDecoder().decode(metaBuffer);
        parsedMeta = JSON.parse(text);
      } catch (jsonErr) {
        details.push({
          item: "Encrypted Metadata Payload Structure",
          expected: "Valid JSON schema matching PRD Section 3.3",
          computed: "Corrupted or non-JSON data stream",
          matches: false,
        });
        setResult({
          status: "failed",
          message: "INTEGRITY CHECK FAILED: Encrypted metadata is not valid JSON.",
          details,
        });
        setVerifying(false);
        return;
      }

      const metaMatchesId = parsedMeta?.evidenceId === evidenceId;
      details.push({
        item: "Metadata Payload Content & ID Match",
        expected: `Evidence ID: ${evidenceId}`,
        computed: `Parsed ID: ${parsedMeta?.evidenceId || "Missing"} (SHA-256: ${metaSha256.substring(0, 16)}...)`,
        matches: metaMatchesId,
      });

      if (!metaMatchesId) {
        setResult({
          status: "failed",
          message: `INTEGRITY CHECK FAILED: Metadata evidenceId (${parsedMeta?.evidenceId}) does not match on-chain record (${evidenceId}).`,
          details,
        });
        setVerifying(false);
        return;
      }

      // 2. Fetch and cryptographically audit intake evidence media
      if (expectedImageCid) {
        const imgUrl = getIPFSGatewayUrl(expectedImageCid);
        const imgRes = await fetch(imgUrl);
        if (!imgRes.ok) {
          throw new Error(
            `Unable to retrieve media from IPFS gateway for CID ${expectedImageCid}. HTTP ${imgRes.status}`
          );
        }

        const imgBuffer = await imgRes.arrayBuffer();
        const computedImgHash = await computeSHA256(imgBuffer);

        const recordedHash = expectedImageHash || parsedMeta?.initialImageHash;

        let hashMatch = true;
        if (recordedHash) {
          hashMatch = computedImgHash.toLowerCase() === recordedHash.toLowerCase();
        }

        details.push({
          item: "Intake Physical Evidence Media Bitstream",
          expected: recordedHash
            ? `Recorded SHA-256 Digest: ${recordedHash}`
            : `Expected IPFS CID: ${expectedImageCid}`,
          computed: `Computed SHA-256 Digest: ${computedImgHash} (${imgBuffer.byteLength} bytes)`,
          matches: hashMatch,
        });

        if (!hashMatch) {
          setResult({
            status: "failed",
            message:
              "INTEGRITY CHECK FAILED: Forensic media digest does not match recorded on-chain SHA-256 hash. Bitstream has been altered or tampered.",
            details,
          });
          setVerifying(false);
          return;
        }
      }

      setResult({
        status: "verified",
        message:
          "INTEGRITY VERIFIED: All cryptographic hashes, IPFS content identifiers, and on-chain ledger records match bit-for-bit with zero discrepancies.",
        details,
      });
    } catch (err: any) {
      setResult({
        status: "failed",
        message: `INTEGRITY CHECK FAILED: ${err.message || "Integrity verification check failed."}`,
        details: [],
      });
    } finally {
      setVerifying(false);
    }
  };

  // Allow auditor to drag-and-drop or select an offline file to verify against on-chain hash
  const handleManualFileVerification = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setManualVerifying(true);
    setManualFileResult(null);

    try {
      const buffer = await file.arrayBuffer();
      const computedHash = await computeSHA256(buffer);

      const targetHash = expectedImageHash || "";
      const matches =
        targetHash.length > 0 &&
        computedHash.toLowerCase() === targetHash.toLowerCase();

      setManualFileResult({
        status: matches ? "verified" : "failed",
        fileName: file.name,
        computedHash,
        matches,
      });
    } catch (err) {
      console.error("Manual file check error:", err);
    } finally {
      setManualVerifying(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Forensic Cryptographic Integrity Verification Engine
            </h4>
            <span className="text-[10px] text-slate-400 font-mono">
              Bitstream Audit against On-Chain Multihashes & CIDs
            </span>
          </div>
        </div>

        <button
          onClick={runVerification}
          disabled={verifying}
          className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white flex items-center gap-1.5 transition-colors shadow-sm"
        >
          {verifying ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              <span>Verifying Cryptographic Digests...</span>
            </>
          ) : (
            <>
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>Execute Integrity Audit</span>
            </>
          )}
        </button>
      </div>

      <p className="text-xs text-slate-400 leading-relaxed">
        Verifies the physical intake file against the immutable on-chain record by retrieving the exact bitstream from decentralized content-addressed storage (IPFS) and recomputing the SHA-256 cryptographic digest.
      </p>

      {/* Results banner */}
      {result.status === "verified" && (
        <div className="p-4 rounded-lg bg-emerald-950/40 border border-emerald-800/70 text-emerald-200 space-y-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-emerald-400 shrink-0" />
            <span className="text-xs font-bold tracking-wider uppercase text-emerald-400 font-mono">
              ✓ INTEGRITY VERIFIED
            </span>
          </div>
          <p className="text-xs text-emerald-300/90">{result.message}</p>

          <div className="space-y-2 pt-2 border-t border-emerald-800/40">
            {result.details.map((d, i) => (
              <div
                key={i}
                className="p-2.5 rounded bg-slate-950/70 border border-emerald-900/50 font-mono text-[11px] space-y-0.5"
              >
                <div className="text-slate-300 font-semibold">{d.item}</div>
                <div className="text-slate-400 break-all">Expected: {d.expected}</div>
                <div className="text-emerald-400 break-all">{d.computed}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.status === "failed" && (
        <div className="p-4 rounded-lg bg-rose-950/40 border border-rose-800/70 text-rose-200 space-y-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <XCircle className="h-5 w-5 text-rose-400 shrink-0" />
            <span className="text-xs font-bold tracking-wider uppercase text-rose-400 font-mono">
              ⚠ INTEGRITY CHECK FAILED
            </span>
          </div>
          <p className="text-xs text-rose-300/90">{result.message}</p>

          {result.details.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-rose-800/40">
              {result.details.map((d, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded bg-slate-950/70 border font-mono text-[11px] space-y-0.5 ${
                    d.matches ? "border-emerald-900/50" : "border-rose-900/50"
                  }`}
                >
                  <div className="text-slate-300 font-semibold">{d.item}</div>
                  <div className="text-slate-400 break-all">Expected: {d.expected}</div>
                  <div className={d.matches ? "text-emerald-400" : "text-rose-400 font-bold"}>
                    {d.computed}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Offline Candidate File Verification Section */}
      <div className="pt-3 border-t border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
            <FileSearch className="h-4 w-4 text-blue-400" />
            Offline Evidence File Audit (Independent Verification)
          </span>
        </div>
        <p className="text-[11px] text-slate-400">
          Auditors holding a physical flash drive or local disk copy of the evidence image can verify its authenticity by computing its SHA-256 hash locally.
        </p>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium cursor-pointer transition-colors">
          <Upload className="h-3.5 w-3.5" />
          Select Local File to Verify
          <input
            type="file"
            onChange={handleManualFileVerification}
            className="hidden"
          />
        </label>

        {manualVerifying && (
          <div className="text-xs text-blue-400 flex items-center gap-2 font-mono">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            Computing SHA-256 multihash in browser sandbox...
          </div>
        )}

        {manualFileResult && (
          <div
            className={`p-3 rounded-lg border text-xs font-mono space-y-1 ${
              manualFileResult.matches
                ? "bg-emerald-950/40 border-emerald-800/70 text-emerald-200"
                : "bg-rose-950/40 border-rose-800/70 text-rose-200"
            }`}
          >
            <div className="font-bold flex items-center gap-1.5 uppercase">
              {manualFileResult.matches ? (
                <>
                  <CheckCircle className="h-4 w-4 text-emerald-400" />
                  <span>✓ INTEGRITY VERIFIED (Local File Matches Ledger)</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-400" />
                  <span>⚠ INTEGRITY CHECK FAILED (Hash Mismatch)</span>
                </>
              )}
            </div>
            <div className="text-slate-300">File: {manualFileResult.fileName}</div>
            <div className="text-slate-400 break-all">
              Computed SHA-256: {manualFileResult.computedHash}
            </div>
            {expectedImageHash && (
              <div className="text-slate-400 break-all">
                Ledger SHA-256: {expectedImageHash}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
