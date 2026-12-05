"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "../../components/wallet/WalletContext";
import { getContract, parseBlockchainError } from "../../lib/blockchain/client";
import { encryptMetadata, computeSHA256 } from "../../lib/encryption/crypto";
import { uploadFileToIPFS, uploadJSONToIPFS } from "../../lib/ipfs/client";
import { TransactionModal } from "../../components/TransactionModal";
import { TxStatus, SensitiveDetails } from "../../lib/types";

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

export default function RegisterEvidencePage() {
  const router = useRouter();
  const { isConnected, roles } = useWallet();

  const [evidenceId, setEvidenceId] = useState<string>(
    `ITEM-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [caseNumber, setCaseNumber] = useState<string>(
    `CASE-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`
  );
  const [evidenceCategory, setEvidenceCategory] =
    useState<string>("Physical Artifact");
  const [description, setDescription] = useState<string>("");
  const [incidentLocation, setIncidentLocation] = useState<string>("");
  const [collectingOfficerName, setCollectingOfficerName] = useState<string>("");
  const [badgeNumber, setBadgeNumber] = useState<string>("");
  const [tamperSealNumber, setTamperSealNumber] = useState<string>(
    `SEAL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
  );
  const [caseNotes, setCaseNotes] = useState<string>("");
  const [encryptionPassphrase, setEncryptionPassphrase] = useState<string>("");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  const [txStatus, setTxStatus] = useState<TxStatus>({
    step: "idle",
    message: "",
  });

  const handleGenerateId = () => {
    setEvidenceId(`ITEM-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const handleGenerateDevKey = () => {
    const chars =
      "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#$*";
    let key = "DevKey-";
    for (let i = 0; i < 18; i++) {
      key += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setEncryptionPassphrase(key);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setFilePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isConnected) {
      alert("Please connect your authorized officer wallet first.");
      return;
    }

    if (!selectedFile) {
      alert("Initial evidence photograph/media file is required.");
      return;
    }

    if (!description.trim() || !incidentLocation.trim()) {
      alert("Please complete all required forensic fields.");
      return;
    }

    if (!encryptionPassphrase || encryptionPassphrase.trim().length < 8) {
      alert(
        "A client encryption passphrase of at least 8 characters is required to protect confidential metadata."
      );
      return;
    }

    try {
      setTxStatus({
        step: "preparing",
        message: "Encrypting metadata client-side and uploading to IPFS...",
      });

      const fileBuffer = await selectedFile.arrayBuffer();
      const initialImageHash = await computeSHA256(fileBuffer);

      const mediaUploadRes = await uploadFileToIPFS(
        selectedFile,
        selectedFile.name
      );
      const initialImageCid = mediaUploadRes.cid;

      const sensitiveDetails: SensitiveDetails = {
        description,
        incidentLocation,
        collectingOfficerName: collectingOfficerName || "Investigating Officer",
        badgeNumber: badgeNumber || "IO-001",
        caseNotes,
        collectionTimestamp: new Date().toISOString(),
        tamperSealNumber,
        evidenceCategory,
      };

      const ciphertext = encryptMetadata(
        sensitiveDetails,
        encryptionPassphrase
      );

      const metadataPayload = {
        evidenceId,
        caseNumber,
        encryptedDetails: ciphertext,
        initialImageCid,
        initialImageHash,
        timestamp: Math.floor(Date.now() / 1000),
      };

      const metaUploadRes = await uploadJSONToIPFS(
        metadataPayload,
        `${evidenceId}-metadata.json`
      );
      const encryptedMetadataHash = metaUploadRes.cid;

      setTxStatus({
        step: "waiting_wallet",
        message: "Please sign the evidence registration transaction in your wallet...",
      });

      const contract = await getContract(true);
      const tx = await contract.registerEvidence(
        evidenceId,
        encryptedMetadataHash,
        initialImageCid
      );

      setTxStatus({
        step: "confirming",
        message: "Mining on-chain transaction block...",
        txHash: tx.hash,
      });

      const receipt = await tx.wait();

      setTxStatus({
        step: "confirmed",
        message: "Evidence successfully locked on EVM ledger!",
        txHash: receipt.hash,
      });
    } catch (err: any) {
      console.error("Evidence registration error:", err);
      const errorMsg = parseBlockchainError(err);
      setTxStatus({
        step: "error",
        message: "Registration failed",
        error: errorMsg,
      });
    }
  };

  return (
    <div>
      <div className="row" style={{ alignItems: "flex-start", marginBottom: "6px" }}>
        <div style={{ flex: "2 1 300px" }}>
          <h1>Register evidence</h1>
          <p className="ec-sub">
            Record a new item and its intake photograph.
          </p>
        </div>
      </div>

      {!roles.isOfficer && !roles.isAdmin && isConnected && (
        <div className="note note-warn" style={{ marginBottom: "18px" }}>
          Connected wallet does not have <span className="mono">OFFICER_ROLE</span>.
          Only an Investigating Officer or Administrator can commit new evidence.
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <h2 className="ec-h2-clean" style={{ marginTop: "8px" }}>
          Identifiers
        </h2>
        <div className="row">
          <div className="f">
            <label htmlFor="reg-evidence-id">
              Evidence ID <i>required</i>
            </label>
            <div style={{ display: "flex", gap: "6px" }}>
              <input
                id="reg-evidence-id"
                type="text"
                required
                className="in mono"
                value={evidenceId}
                onChange={(e) => setEvidenceId(e.target.value)}
              />
              <button
                type="button"
                onClick={handleGenerateId}
                className="bt2"
                title="Generate new ID"
              >
                Generate
              </button>
            </div>
          </div>

          <div className="f">
            <label htmlFor="reg-case-number">
              Case number <i>required</i>
            </label>
            <input
              id="reg-case-number"
              type="text"
              required
              className="in mono"
              value={caseNumber}
              onChange={(e) => setCaseNumber(e.target.value)}
            />
          </div>

          <div className="f">
            <label htmlFor="reg-seal-id">
              Tamper seal identifier <i>optional</i>
            </label>
            <input
              id="reg-seal-id"
              type="text"
              className="in mono"
              value={tamperSealNumber}
              onChange={(e) => setTamperSealNumber(e.target.value)}
            />
          </div>
        </div>

        <h2>Intake photograph</h2>
        <div className="cols">
          <div>
            <p style={{ marginTop: 0 }}>
              Photograph the item as received, showing packaging and seal.
              Required. Do not edit it. A SHA-256 digest is calculated in your
              browser.
            </p>
            <label className="bt2" style={{ width: "fit-content" }}>
              {filePreview ? "Replace photograph" : "Select photograph"}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="ph" role="img" aria-label="Photo preview">
            {filePreview ? (
              <>
                <img
                  src={filePreview}
                  alt="Evidence intake preview"
                  style={{
                    maxWidth: "100%",
                    maxHeight: "220px",
                    objectFit: "contain",
                  }}
                />
                <span>
                  {selectedFile?.name} · Selected · fingerprint will be recorded
                  on submit
                </span>
              </>
            ) : (
              <>
                <CameraOutlineSvg />
                <span>No intake photograph selected</span>
              </>
            )}
          </div>
        </div>

        <h2>Evidence details</h2>
        <div className="note" style={{ marginBottom: "14px" }}>
          Details in this section are encrypted before they leave your browser.
          Only authorized roles with the passphrase can read them.
        </div>

        <div className="row">
          <div className="f">
            <label htmlFor="reg-category">
              Category <i>required</i>
            </label>
            <select
              id="reg-category"
              className="in"
              value={evidenceCategory}
              onChange={(e) => setEvidenceCategory(e.target.value)}
            >
              <option value="Physical Artifact">Physical Artifact</option>
              <option value="Digital Storage / Mobile Device">
                Digital Storage / Mobile Device
              </option>
              <option value="Forensic Biological Sample">
                Forensic Biological Sample
              </option>
              <option value="Documentary Evidence">Documentary Evidence</option>
              <option value="Ballistics / Weaponry">Ballistics / Weaponry</option>
            </select>
          </div>

          <div className="f">
            <label htmlFor="reg-location">
              Collection location <i>required</i>
            </label>
            <input
              id="reg-location"
              type="text"
              required
              className="in"
              placeholder="e.g. 142 Elm St, Suite 4B, Sector 7"
              value={incidentLocation}
              onChange={(e) => setIncidentLocation(e.target.value)}
            />
          </div>
        </div>

        <div className="row">
          <div className="f">
            <label htmlFor="reg-officer">
              Collecting officer <i>optional</i>
            </label>
            <input
              id="reg-officer"
              type="text"
              className="in"
              placeholder="Detective J. Vance"
              value={collectingOfficerName}
              onChange={(e) => setCollectingOfficerName(e.target.value)}
            />
          </div>

          <div className="f">
            <label htmlFor="reg-badge">
              Badge number <i>optional</i>
            </label>
            <input
              id="reg-badge"
              type="text"
              className="in mono"
              placeholder="BADGE-8849"
              value={badgeNumber}
              onChange={(e) => setBadgeNumber(e.target.value)}
            />
          </div>
        </div>

        <div className="f">
          <label htmlFor="reg-description">
            Item description <i>required</i>
          </label>
          <textarea
            id="reg-description"
            required
            rows={3}
            className="in"
            placeholder="Detailed description of item, model number, visible serial numbers, brand, and condition..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="f">
          <label htmlFor="reg-notes">
            Confidential case notes <i>optional</i>
          </label>
          <textarea
            id="reg-notes"
            rows={2}
            className="in"
            placeholder="Chain of custody precautions, storage requirements, forensic lab tests needed..."
            value={caseNotes}
            onChange={(e) => setCaseNotes(e.target.value)}
          />
        </div>

        <div className="f">
          <label htmlFor="reg-passphrase">
            Encryption passphrase <i>required · minimum 8 characters</i>
          </label>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <input
              id="reg-passphrase"
              type="password"
              required
              className="in mono"
              style={{ flex: "1 1 240px" }}
              placeholder="Enter minimum 8-character secret passphrase..."
              value={encryptionPassphrase}
              onChange={(e) => setEncryptionPassphrase(e.target.value)}
            />
            <button
              type="button"
              onClick={handleGenerateDevKey}
              className="bt2"
            >
              Generate session key
            </button>
          </div>
          <small style={{ color: "#526763", marginTop: "4px" }}>
            AES-256 client-side symmetric passphrase (development mode). Never
            stored on-chain or on IPFS.
          </small>
        </div>

        <div style={{ marginTop: "18px" }}>
          <button
            type="submit"
            disabled={txStatus.step !== "idle" && txStatus.step !== "error"}
            className="btn"
          >
            Register evidence
          </button>
        </div>
      </form>

      <TransactionModal
        status={txStatus}
        title="Register evidence"
        onClose={() => setTxStatus({ step: "idle", message: "" })}
        onSuccessAction={() =>
          router.push(`/evidence/${encodeURIComponent(evidenceId)}`)
        }
        successActionLabel="View evidence record"
      />
    </div>
  );
}
