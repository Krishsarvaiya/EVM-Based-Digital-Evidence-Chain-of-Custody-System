import { expect } from "chai";
import hre from "hardhat";
import CryptoJS from "crypto-js";
import { SensitiveDetails } from "../lib/types";

function encryptMetadata(details: any, secretKey: string): string {
  return CryptoJS.AES.encrypt(JSON.stringify(details), secretKey).toString();
}

function decryptMetadata(ciphertext: string, secretKey: string): any {
  const bytes = CryptoJS.AES.decrypt(ciphertext, secretKey);
  return JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
}

async function computeSHA256(data: Buffer): Promise<string> {
  const wordArray = CryptoJS.lib.WordArray.create(new Uint8Array(data) as any);
  return CryptoJS.SHA256(wordArray).toString(CryptoJS.enc.Hex);
}

const { ethers } = hre;

describe("End-to-End Forensic Workflow Integration", function () {
  it("Executes the complete PRD Section 30 lifecycle: Admin -> IO -> Custodian 1 -> Handover -> Auditor Verification", async function () {
    const [admin, officer, custodian, auditor] = await ethers.getSigners();

    const OFFICER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("OFFICER_ROLE"));
    const CUSTODIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("CUSTODIAN_ROLE"));
    const AUDITOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("AUDITOR_ROLE"));

    // 1. Deploy Smart Contract
    const Factory = await ethers.getContractFactory("EvidenceChainOfCustody");
    const contract = await Factory.deploy();
    await contract.waitForDeployment();

    // 2. Admin Assigns Roles
    await contract.grantRole(OFFICER_ROLE, officer.address);
    await contract.grantRole(CUSTODIAN_ROLE, custodian.address);
    await contract.grantRole(AUDITOR_ROLE, auditor.address);

    expect(await contract.hasRole(OFFICER_ROLE, officer.address)).to.be.true;
    expect(await contract.hasRole(CUSTODIAN_ROLE, custodian.address)).to.be.true;
    expect(await contract.hasRole(AUDITOR_ROLE, auditor.address)).to.be.true;

    // 3. Officer Prepares Evidence & Client-Side AES-256 Encryption
    const evidenceId = "ITEM-5075";
    const caseNumber = "CASE-2026-889";
    const secretKey = "ForensicSuperSecretPassphrase!";

    const sensitiveInfo: SensitiveDetails = {
      description: "Recovered encrypted SSD containing suspect financial logs",
      incidentLocation: "Building 4, Sector 12 Warehouse",
      collectingOfficerName: "Detective Sarah Connor",
      badgeNumber: "BADGE-9941",
      caseNotes: "Bagged in anti-static Faraday pouch. Tamper seal #883921 applied.",
      collectionTimestamp: new Date().toISOString(),
      tamperSealNumber: "SEAL-883921",
      evidenceCategory: "Digital Storage / Mobile Device",
    };

    const ciphertext = encryptMetadata(sensitiveInfo, secretKey);
    expect(ciphertext).to.not.include("Recovered encrypted SSD");

    // Verify decryption works
    const decrypted = decryptMetadata(ciphertext, secretKey);
    expect(decrypted.description).to.equal(sensitiveInfo.description);
    expect(decrypted.tamperSealNumber).to.equal("SEAL-883921");

    // 4. Initial Media SHA-256 Digest & Mock IPFS pinning
    const mockImageBytes = Buffer.from("RAW_FORENSIC_SSD_PHOTO_BYTES_AT_SCENE");
    const initialImageHash = await computeSHA256(mockImageBytes);
    const initialMediaCid = "QmInitialSsdPhotoAtCrimeScene123456789";
    const metadataCid = "QmEncryptedMetadataDocumentWithAes256";

    // 5. Officer Registers Evidence On-Chain
    const regTx = await contract.connect(officer).registerEvidence(
      evidenceId,
      metadataCid,
      initialMediaCid
    );
    await regTx.wait();

    let evidence = await contract.getEvidence(evidenceId);
    expect(evidence.status).to.equal(0); // CheckedIn
    expect(evidence.currentCustodian).to.equal(officer.address);
    expect(evidence.assignedIO).to.equal(officer.address);
    expect(evidence.recordCount).to.equal(1n);

    // 6. Custodian Requests Custody Transfer
    const reqTx = await contract.connect(custodian).requestCustodyTransfer(evidenceId);
    await reqTx.wait();

    evidence = await contract.getEvidence(evidenceId);
    expect(evidence.status).to.equal(1); // TransferRequested
    expect(evidence.pendingCustodian).to.equal(custodian.address);

    // 7. Officer Approves Transfer
    const appTx = await contract.connect(officer).approveTransfer(evidenceId);
    await appTx.wait();

    evidence = await contract.getEvidence(evidenceId);
    expect(evidence.status).to.equal(2); // TransferApproved

    // 8. Custodian Captures Mandatory Condition Photo & Confirms Receipt
    const mockConditionPhoto = Buffer.from("PHOTO_TAKEN_AT_LAB_SHOWING_SEAL_INTACT");
    const conditionProofCid = "QmProofConditionAtForensicLab987654321";

    const confTx = await contract.connect(custodian).confirmReceipt(
      evidenceId,
      conditionProofCid,
      "SSD received at Central Forensics. Tamper seal 883921 inspected: 100% Intact."
    );
    await confTx.wait();

    evidence = await contract.getEvidence(evidenceId);
    expect(evidence.status).to.equal(0); // CheckedIn with new custodian
    expect(evidence.currentCustodian).to.equal(custodian.address);
    expect(evidence.pendingCustodian).to.equal(ethers.ZeroAddress);
    expect(evidence.recordCount).to.equal(2n);

    // 9. Auditor Queries Full Lifecycle & History
    const history = await contract.getCustodyHistory(evidenceId);
    expect(history.length).to.equal(2);

    // Initial record
    expect(history[0].custodian).to.equal(officer.address);
    expect(history[0].ipfsHash).to.equal(initialMediaCid);

    // Handover record
    expect(history[1].custodian).to.equal(custodian.address);
    expect(history[1].ipfsHash).to.equal(conditionProofCid);
    expect(history[1].statusNote).to.include("Tamper seal 883921 inspected");

    // 10. Auditor Integrity Check verification
    const recomputedHash = await computeSHA256(mockImageBytes);
    expect(recomputedHash).to.equal(initialImageHash);
  });
});
