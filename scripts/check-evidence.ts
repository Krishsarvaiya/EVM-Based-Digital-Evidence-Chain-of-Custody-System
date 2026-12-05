import hre from "hardhat";

const { ethers } = hre;

async function main() {
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const contract = await ethers.getContractAt("EvidenceChainOfCustody", contractAddress);

  const ids = await contract.getAllEvidenceIds();
  console.log("Registered evidence items:", ids);

  for (const id of ids) {
    const e = await contract.getEvidence(id);
    console.log(`- ${id}: status=${e.status} (0=CheckedIn, 1=Requested, 2=Approved), currentCustodian=${e.currentCustodian}`);
  }
}

main().catch((err) => {
  console.error("Error:", err);
  process.exitCode = 1;
});
