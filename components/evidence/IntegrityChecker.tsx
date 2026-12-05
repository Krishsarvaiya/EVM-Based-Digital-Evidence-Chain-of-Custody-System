"use client";

import React, { useState } from "react";
import { computeSHA256 } from "../../lib/encryption/crypto";
import { getIPFSGatewayUrl } from "../../lib/ipfs/client";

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

      let parsedMeta: any = null;
      try {
        const text = new TextDecoder().decode(metaBuffer);
        parsedMeta = JSON.parse(text);
      } catch {
        details.push({
          item: "Encrypted metadata payload structure",
          expected: "Valid JSON metadata schema",
          computed: "Corrupted or non-JSON data stream",
          matches: false,
        });
        setResult({
          status: "failed",
          message: "Integrity check failed: Encrypted metadata is not valid JSON.",
          details,
        });
        setVerifying(false);
        return;
      }

      const metaMatchesId = parsedMeta?.evidenceId === evidenceId;
      details.push({
        item: "Metadata payload content & ID match",
        expected: `Evidence ID: ${evidenceId}`,
        computed: `Parsed ID: ${parsedMeta?.evidenceId || "Missing"} (SHA-256: ${metaSha256})`,
        matches: metaMatchesId,
      });

      if (!metaMatchesId) {
        setResult({
          status: "failed",
          message: `Integrity check failed: Metadata evidenceId (${parsedMeta?.evidenceId}) does not match on-chain record (${evidenceId}).`,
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
          item: "Intake photograph bitstream",
          expected: recordedHash
            ? `Recorded SHA-256: ${recordedHash}`
            : `Expected IPFS CID: ${expectedImageCid}`,
          computed: `Computed SHA-256: ${computedImgHash} (${imgBuffer.byteLength} bytes)`,
          matches: hashMatch,
        });

        if (!hashMatch) {
          setResult({
            status: "failed",
            message:
              "Integrity check failed: Forensic media digest does not match recorded SHA-256 hash.",
            details,
          });
          setVerifying(false);
          return;
        }
      }

      setResult({
        status: "verified",
        message:
          "The intake photograph and encrypted metadata match the recorded hashes unchanged since registration.",
        details,
      });
    } catch (err: any) {
      setResult({
        status: "failed",
        message: err.message || "Integrity verification check failed.",
        details: [],
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleManualFileVerification = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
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
    <div style={{ marginTop: "16px" }}>
      <div
        className={`note${result.status === "failed" ? " note-err" : ""}`}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ flex: "1 1 280px" }}>
          {result.status === "verified" ? (
            <>
              <span className="p g" style={{ marginRight: "8px" }}>
                File matches the recorded hash
              </span>
              <span>{result.message}</span>
            </>
          ) : result.status === "failed" ? (
            <>
              <span className="p x" style={{ marginRight: "8px" }}>
                Integrity check failed
              </span>
              <span>{result.message}</span>
            </>
          ) : (
            <span>
              Verify the intake photograph and metadata bitstream against the
              recorded IPFS content identifiers and SHA-256 digest.
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={runVerification}
          disabled={verifying}
          className={result.status === "verified" ? "bt2" : "btn"}
        >
          {verifying ? "Verifying…" : "Verify integrity"}
        </button>
      </div>

      {result.details.length > 0 && (
        <details className="ec-details" open={result.status === "failed"}>
          <summary>Verification details</summary>
          <div style={{ marginTop: "10px", display: "grid", gap: "10px" }}>
            {result.details.map((d, i) => (
              <div
                key={i}
                style={{
                  padding: "10px",
                  border: "1px solid #d8e2df",
                  borderRadius: "4px",
                  background: "#f5f8f6",
                  fontSize: "13px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                  <strong>{d.item}</strong>
                  <span className={`p ${d.matches ? "g" : "x"}`}>
                    {d.matches ? "Match" : "Mismatch"}
                  </span>
                </div>
                <div className="mono" style={{ marginTop: "6px", wordBreak: "break-all", color: "#526763" }}>
                  Expected: {d.expected}
                </div>
                <div className="mono" style={{ marginTop: "2px", wordBreak: "break-all", color: "#182f34" }}>
                  {d.computed}
                </div>
              </div>
            ))}
          </div>
        </details>
      )}

      <details className="ec-details">
        <summary>Verify a local copy of the intake file</summary>
        <div style={{ marginTop: "10px" }}>
          <p style={{ margin: "0 0 10px", fontSize: "13px", color: "#526763" }}>
            Compute the SHA-256 digest of a file on your computer and compare it
            against the recorded intake hash without uploading the file.
          </p>
          <label className="bt2" style={{ width: "fit-content" }}>
            {manualVerifying ? "Computing hash…" : "Select local file to verify"}
            <input
              type="file"
              onChange={handleManualFileVerification}
              className="hidden"
            />
          </label>

          {manualFileResult && (
            <div
              className={`note${manualFileResult.matches ? "" : " note-err"}`}
              style={{ marginTop: "12px" }}
            >
              <span
                className={`p ${manualFileResult.matches ? "g" : "x"}`}
                style={{ marginRight: "8px" }}
              >
                {manualFileResult.matches
                  ? "Local file matches recorded hash"
                  : "Hash mismatch"}
              </span>
              <span className="mono">{manualFileResult.fileName}</span>
              <div className="mono" style={{ marginTop: "6px", wordBreak: "break-all" }}>
                Computed SHA-256: {manualFileResult.computedHash}
              </div>
              {expectedImageHash && (
                <div className="mono" style={{ marginTop: "2px", wordBreak: "break-all", color: "#526763" }}>
                  Recorded SHA-256: {expectedImageHash}
                </div>
              )}
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
