import hre from "hardhat";

const { ethers } = hre;

async function main() {
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const contract = await ethers.getContractAt("EvidenceChainOfCustody", contractAddress);

  const e = await contract.getEvidence("ITEM-2855");
  console.log("ITEM-2855 details:");
  console.log("Status:", e.status.toString(), "(2 = TransferApproved)");
  console.log("Current Custodian:", e.currentCustodian);
  console.log("Assigned IO:", e.assignedIO);
  console.log("Pending Custodian:", e.pendingCustodian);
}

main().catch(console.error);
