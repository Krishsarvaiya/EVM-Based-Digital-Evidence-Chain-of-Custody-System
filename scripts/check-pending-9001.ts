import hre from "hardhat";

const { ethers } = hre;

async function main() {
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const contract = await ethers.getContractAt("EvidenceChainOfCustody", contractAddress);

  const e = await contract.getEvidence("ITEM-9001");
  console.log("ITEM-9001:");
  console.log("Status:", e.status.toString(), "(2 = TransferApproved)");
  console.log("Current Custodian:", e.currentCustodian);
  console.log("Pending Custodian:", e.pendingCustodian);
}

main().catch(console.error);
