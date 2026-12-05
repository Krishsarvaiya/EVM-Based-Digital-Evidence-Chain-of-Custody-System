import hre from "hardhat";

const { ethers } = hre;

async function main() {
  const targetAddress = "0x4a7a0f1fc2c7c02c53262cbf1c813170faad4f2b";
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  
  await hre.network.provider.request({
    method: "hardhat_impersonateAccount",
    params: [targetAddress],
  });

  const impersonatedSigner = await ethers.getSigner(targetAddress);
  const contract = await ethers.getContractAt("EvidenceChainOfCustody", contractAddress, impersonatedSigner);

  console.log("=== Testing requestCustodyTransfer for ITEM-9001 ===");
  const e = await contract.getEvidence("ITEM-9001");
  console.log("ITEM-9001 status:", e.status.toString(), "(0=CheckedIn)");
  console.log("Current custodian:", e.currentCustodian);
  console.log("Caller:", targetAddress);

  try {
    const tx = await contract.requestCustodyTransfer("ITEM-9001");
    const receipt = await tx.wait();
    console.log("Transfer requested successfully! Tx hash:", receipt.hash);
  } catch (err: any) {
    console.error("CALL REVERTED! Error:", err.message);
  }
}

main().catch(console.error);
