import { expect } from "chai";
import hre from "hardhat";
const { ethers } = hre;
import { EvidenceChainOfCustody } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("EvidenceChainOfCustody", function () {
  let contract: EvidenceChainOfCustody;
  let admin: SignerWithAddress;
  let officer: SignerWithAddress;
  let custodian1: SignerWithAddress;
  let custodian2: SignerWithAddress;
  let auditor: SignerWithAddress;
  let unauthorized: SignerWithAddress;

  const OFFICER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("OFFICER_ROLE"));
  const CUSTODIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("CUSTODIAN_ROLE"));
  const AUDITOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("AUDITOR_ROLE"));

  const EVIDENCE_ID_1 = "ITEM-5075";
  const EVIDENCE_ID_2 = "ITEM-5076";
  const METADATA_CID = "QmEncryptedMetadataHash123456789";
  const INITIAL_MEDIA_CID = "QmInitialMediaHash123456789";
  const PROOF_CID = "QmProofOfConditionHash987654321";

  beforeEach(async function () {
    [admin, officer, custodian1, custodian2, auditor, unauthorized] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("EvidenceChainOfCustody");
    contract = await Factory.deploy();
    await contract.waitForDeployment();

    // Assign roles from admin
    await contract.grantRole(OFFICER_ROLE, officer.address);
    await contract.grantRole(CUSTODIAN_ROLE, custodian1.address);
    await contract.grantRole(CUSTODIAN_ROLE, custodian2.address);
    await contract.grantRole(AUDITOR_ROLE, auditor.address);
  });

  describe("Access Control & Role Initialization", function () {
    it("Deployer should have DEFAULT_ADMIN_ROLE and OFFICER_ROLE", async function () {
      const defaultAdmin = await contract.DEFAULT_ADMIN_ROLE();
      expect(await contract.hasRole(defaultAdmin, admin.address)).to.be.true;
      expect(await contract.hasRole(OFFICER_ROLE, admin.address)).to.be.true;
    });

    it("Admin can assign and revoke roles", async function () {
      expect(await contract.hasRole(OFFICER_ROLE, officer.address)).to.be.true;
      await contract.revokeRole(OFFICER_ROLE, officer.address);
      expect(await contract.hasRole(OFFICER_ROLE, officer.address)).to.be.false;

      await contract.grantRole(OFFICER_ROLE, officer.address);
      expect(await contract.hasRole(OFFICER_ROLE, officer.address)).to.be.true;
    });

    it("Unauthorized account cannot assign roles", async function () {
      await expect(
        contract.connect(unauthorized).grantRole(OFFICER_ROLE, unauthorized.address)
      ).to.be.reverted;
    });
  });

  describe("Evidence Registration", function () {
    it("Officer can successfully register new evidence", async function () {
      const tx = await contract.connect(officer).registerEvidence(
        EVIDENCE_ID_1,
        METADATA_CID,
        INITIAL_MEDIA_CID
      );

      await expect(tx)
        .to.emit(contract, "EvidenceRegistered")
        .withArgs(
          EVIDENCE_ID_1,
          officer.address,
          METADATA_CID,
          INITIAL_MEDIA_CID,
          (ts: bigint) => ts > 0n
        );

      const evidence = await contract.getEvidence(EVIDENCE_ID_1);
      expect(evidence.evidenceId).to.equal(EVIDENCE_ID_1);
      expect(evidence.encryptedMetadataHash).to.equal(METADATA_CID);
      expect(evidence.currentCustodian).to.equal(officer.address);
      expect(evidence.assignedIO).to.equal(officer.address);
      expect(evidence.status).to.equal(0); // CheckedIn
      expect(evidence.pendingCustodian).to.equal(ethers.ZeroAddress);
      expect(evidence.recordCount).to.equal(1n);

      const history = await contract.getCustodyHistory(EVIDENCE_ID_1);
      expect(history.length).to.equal(1);
      expect(history[0].custodian).to.equal(officer.address);
      expect(history[0].ipfsHash).to.equal(INITIAL_MEDIA_CID);
      expect(history[0].statusNote).to.equal("Initial Registration and Intake");

      const allIds = await contract.getAllEvidenceIds();
      expect(allIds).to.deep.equal([EVIDENCE_ID_1]);
    });

    it("Unauthorized account cannot register evidence", async function () {
      await expect(
        contract.connect(unauthorized).registerEvidence(
          EVIDENCE_ID_1,
          METADATA_CID,
          INITIAL_MEDIA_CID
        )
      ).to.be.reverted;
    });

    it("Cannot register duplicate Evidence ID", async function () {
      await contract.connect(officer).registerEvidence(
        EVIDENCE_ID_1,
        METADATA_CID,
        INITIAL_MEDIA_CID
      );

      await expect(
        contract.connect(officer).registerEvidence(
          EVIDENCE_ID_1,
          METADATA_CID,
          INITIAL_MEDIA_CID
        )
      ).to.be.revertedWith("Evidence ID already exists");
    });

    it("Rejects empty parameters during registration", async function () {
      await expect(
        contract.connect(officer).registerEvidence("", METADATA_CID, INITIAL_MEDIA_CID)
      ).to.be.revertedWith("Evidence ID cannot be empty");

      await expect(
        contract.connect(officer).registerEvidence(EVIDENCE_ID_1, "", INITIAL_MEDIA_CID)
      ).to.be.revertedWith("Metadata CID cannot be empty");

      await expect(
        contract.connect(officer).registerEvidence(EVIDENCE_ID_1, METADATA_CID, "")
      ).to.be.revertedWith("Initial media CID cannot be empty");
    });
  });

  describe("Custody Transfer Workflow", function () {
    beforeEach(async function () {
      await contract.connect(officer).registerEvidence(
        EVIDENCE_ID_1,
        METADATA_CID,
        INITIAL_MEDIA_CID
      );
    });

    it("Custodian can request transfer and state transitions to TransferRequested", async function () {
      const tx = await contract.connect(custodian1).requestCustodyTransfer(EVIDENCE_ID_1);

      await expect(tx)
        .to.emit(contract, "TransferRequested")
        .withArgs(
          EVIDENCE_ID_1,
          officer.address,
          custodian1.address,
          (ts: bigint) => ts > 0n
        );

      const evidence = await contract.getEvidence(EVIDENCE_ID_1);
      expect(evidence.status).to.equal(1); // TransferRequested
      expect(evidence.pendingCustodian).to.equal(custodian1.address);
    });

    it("Unauthorized user without CUSTODIAN_ROLE cannot request transfer", async function () {
      await expect(
        contract.connect(unauthorized).requestCustodyTransfer(EVIDENCE_ID_1)
      ).to.be.reverted;
    });

    it("Current custodian cannot request transfer to themselves", async function () {
      await contract.grantRole(CUSTODIAN_ROLE, officer.address);
      await expect(
        contract.connect(officer).requestCustodyTransfer(EVIDENCE_ID_1)
      ).to.be.revertedWith("Caller already current custodian");
    });

    it("Cannot request transfer on an item that is already in TransferRequested state", async function () {
      await contract.connect(custodian1).requestCustodyTransfer(EVIDENCE_ID_1);

      await expect(
        contract.connect(custodian2).requestCustodyTransfer(EVIDENCE_ID_1)
      ).to.be.revertedWith("Evidence not available for transfer");
    });

    it("Assigned IO can approve transfer and state transitions to TransferApproved", async function () {
      await contract.connect(custodian1).requestCustodyTransfer(EVIDENCE_ID_1);

      const tx = await contract.connect(officer).approveTransfer(EVIDENCE_ID_1);

      await expect(tx)
        .to.emit(contract, "TransferApproved")
        .withArgs(
          EVIDENCE_ID_1,
          officer.address,
          custodian1.address,
          (ts: bigint) => ts > 0n
        );

      const evidence = await contract.getEvidence(EVIDENCE_ID_1);
      expect(evidence.status).to.equal(2); // TransferApproved
    });

    it("Unauthorized person cannot approve transfer", async function () {
      await contract.connect(custodian1).requestCustodyTransfer(EVIDENCE_ID_1);

      await expect(
        contract.connect(unauthorized).approveTransfer(EVIDENCE_ID_1)
      ).to.be.revertedWith("Unauthorized approval: must be assigned IO, current custodian, or Admin");
    });

    it("Cannot approve transfer if none was requested", async function () {
      await expect(
        contract.connect(officer).approveTransfer(EVIDENCE_ID_1)
      ).to.be.revertedWith("No pending transfer request to approve");
    });

    it("Either IO, pending custodian, or Admin can cancel a pending transfer", async function () {
      await contract.connect(custodian1).requestCustodyTransfer(EVIDENCE_ID_1);

      const tx = await contract.connect(custodian1).cancelTransferRequest(EVIDENCE_ID_1);
      await expect(tx)
        .to.emit(contract, "TransferCancelled")
        .withArgs(EVIDENCE_ID_1, custodian1.address, (ts: bigint) => ts > 0n);

      const evidence = await contract.getEvidence(EVIDENCE_ID_1);
      expect(evidence.status).to.equal(0); // CheckedIn
      expect(evidence.pendingCustodian).to.equal(ethers.ZeroAddress);
    });
  });

  describe("Receipt Confirmation with Proof of Condition", function () {
    beforeEach(async function () {
      await contract.connect(officer).registerEvidence(
        EVIDENCE_ID_1,
        METADATA_CID,
        INITIAL_MEDIA_CID
      );
      await contract.connect(custodian1).requestCustodyTransfer(EVIDENCE_ID_1);
    });

    it("Cannot confirm receipt if transfer has NOT been approved yet", async function () {
      await expect(
        contract.connect(custodian1).confirmReceipt(
          EVIDENCE_ID_1,
          PROOF_CID,
          "Package intact and sealed"
        )
      ).to.be.revertedWith("Transfer has not been approved");
    });

    it("Approved custodian can confirm receipt with proof photo", async function () {
      await contract.connect(officer).approveTransfer(EVIDENCE_ID_1);

      const tx = await contract.connect(custodian1).confirmReceipt(
        EVIDENCE_ID_1,
        PROOF_CID,
        "Package seal inspected: Intact"
      );

      await expect(tx)
        .to.emit(contract, "CustodyConfirmed")
        .withArgs(
          EVIDENCE_ID_1,
          custodian1.address,
          PROOF_CID,
          "Package seal inspected: Intact",
          (ts: bigint) => ts > 0n
        );

      const evidence = await contract.getEvidence(EVIDENCE_ID_1);
      expect(evidence.currentCustodian).to.equal(custodian1.address);
      expect(evidence.pendingCustodian).to.equal(ethers.ZeroAddress);
      expect(evidence.status).to.equal(0); // CheckedIn
      expect(evidence.recordCount).to.equal(2n);

      const history = await contract.getCustodyHistory(EVIDENCE_ID_1);
      expect(history.length).to.equal(2);
      expect(history[1].custodian).to.equal(custodian1.address);
      expect(history[1].ipfsHash).to.equal(PROOF_CID);
      expect(history[1].statusNote).to.equal("Package seal inspected: Intact");
    });

    it("Receipt fails if proof-of-condition photo CID is empty", async function () {
      await contract.connect(officer).approveTransfer(EVIDENCE_ID_1);

      await expect(
        contract.connect(custodian1).confirmReceipt(
          EVIDENCE_ID_1,
          "",
          "Empty photo"
        )
      ).to.be.revertedWith("Proof-of-condition IPFS CID is mandatory");
    });

    it("Different custodian cannot confirm receipt of another person's transfer", async function () {
      await contract.connect(officer).approveTransfer(EVIDENCE_ID_1);

      await expect(
        contract.connect(custodian2).confirmReceipt(
          EVIDENCE_ID_1,
          PROOF_CID,
          "Attempted hijack"
        )
      ).to.be.revertedWith("Sender is not designated pending custodian");
    });
  });

  describe("Multi-hop Sequential Custody Chain", function () {
    it("Supports complete lifecycle: Officer -> Custodian 1 -> Custodian 2", async function () {
      // 1. Officer registers
      await contract.connect(officer).registerEvidence(
        EVIDENCE_ID_1,
        METADATA_CID,
        INITIAL_MEDIA_CID
      );

      // 2. Transfer to Custodian 1
      await contract.connect(custodian1).requestCustodyTransfer(EVIDENCE_ID_1);
      await contract.connect(officer).approveTransfer(EVIDENCE_ID_1);
      await contract.connect(custodian1).confirmReceipt(
        EVIDENCE_ID_1,
        "QmProofHop1",
        "Received at Central Forensic Lab"
      );

      // Check state
      let evidence = await contract.getEvidence(EVIDENCE_ID_1);
      expect(evidence.currentCustodian).to.equal(custodian1.address);

      // 3. Custodian 2 requests from Custodian 1
      await contract.connect(custodian2).requestCustodyTransfer(EVIDENCE_ID_1);
      // Custodian 1 approves transfer to Custodian 2
      await contract.connect(custodian1).approveTransfer(EVIDENCE_ID_1);
      // Custodian 2 confirms with their condition photo
      await contract.connect(custodian2).confirmReceipt(
        EVIDENCE_ID_1,
        "QmProofHop2",
        "Received at Courtroom Vault"
      );

      evidence = await contract.getEvidence(EVIDENCE_ID_1);
      expect(evidence.currentCustodian).to.equal(custodian2.address);
      expect(evidence.recordCount).to.equal(3n);

      const history = await contract.getCustodyHistory(EVIDENCE_ID_1);
      expect(history.length).to.equal(3);
      expect(history[0].custodian).to.equal(officer.address);
      expect(history[1].custodian).to.equal(custodian1.address);
      expect(history[1].ipfsHash).to.equal("QmProofHop1");
      expect(history[2].custodian).to.equal(custodian2.address);
      expect(history[2].ipfsHash).to.equal("QmProofHop2");
    });
  });

  describe("Security Edge Cases & Reverts", function () {
    it("Nonexistent evidence cannot be transferred, approved, or received", async function () {
      await expect(
        contract.connect(custodian1).requestCustodyTransfer("NONEXISTENT-ITEM")
      ).to.be.revertedWith("Evidence does not exist");

      await expect(
        contract.connect(officer).approveTransfer("NONEXISTENT-ITEM")
      ).to.be.revertedWith("Evidence does not exist");

      await expect(
        contract.connect(custodian1).confirmReceipt("NONEXISTENT-ITEM", PROOF_CID, "note")
      ).to.be.revertedWith("Evidence does not exist");
    });

    it("Receipt cannot happen if transfer was cancelled after approval", async function () {
      await contract.connect(officer).registerEvidence(
        EVIDENCE_ID_1,
        METADATA_CID,
        INITIAL_MEDIA_CID
      );
      await contract.connect(custodian1).requestCustodyTransfer(EVIDENCE_ID_1);
      await contract.connect(officer).approveTransfer(EVIDENCE_ID_1);

      // Cancel transfer
      await contract.connect(officer).cancelTransferRequest(EVIDENCE_ID_1);

      // Attempt receipt must fail
      await expect(
        contract.connect(custodian1).confirmReceipt(EVIDENCE_ID_1, PROOF_CID, "intact")
      ).to.be.revertedWith("Transfer has not been approved");
    });

    it("Reverts when requesting out-of-bounds custody history index", async function () {
      await contract.connect(officer).registerEvidence(
        EVIDENCE_ID_1,
        METADATA_CID,
        INITIAL_MEDIA_CID
      );
      await expect(
        contract.getCustodyRecord(EVIDENCE_ID_1, 5)
      ).to.be.revertedWith("Index out of bounds");
    });

    it("Correctly returns evidenceExists boolean", async function () {
      expect(await contract.evidenceExists("NONEXISTENT")).to.be.false;
      await contract.connect(officer).registerEvidence(
        EVIDENCE_ID_1,
        METADATA_CID,
        INITIAL_MEDIA_CID
      );
      expect(await contract.evidenceExists(EVIDENCE_ID_1)).to.be.true;
    });

    it("Unauthorized user cannot revoke roles", async function () {
      await expect(
        contract.connect(unauthorized).revokeRole(OFFICER_ROLE, officer.address)
      ).to.be.reverted;
    });
  });
});
