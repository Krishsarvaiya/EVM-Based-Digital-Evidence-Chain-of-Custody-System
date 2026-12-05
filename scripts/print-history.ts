import hre from "hardhat";

const { ethers } = hre;

async function main() {
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const contract = await ethers.getContractAt("EvidenceChainOfCustody", contractAddress);

  const e = await contract.getEvidence("ITEM-2855");
  console.log("=== ITEM-2855 ON-CHAIN STATE ===");
  console.log("Status:", e.status.toString(), "(0 = CheckedIn)");
  console.log("Current Custodian:", e.currentCustodian);
  console.log("Assigned IO:", e.assignedIO);
  console.log("Pending Custodian:", e.pendingCustodian);
  console.log("Record Count:", e.recordCount.toString());

  const history = await contract.getCustodyHistory("ITEM-2855");
  console.log("\n=== CUSTODY HISTORY RECORDS ===");
  history.forEach((rec, idx) => {
    console.log(`[Record #${idx}] Custodian: ${rec.custodian} | CID: ${rec.ipfsHash} | Note: "${rec.statusNote}"`);
  });
}

main().catch(console.error);
