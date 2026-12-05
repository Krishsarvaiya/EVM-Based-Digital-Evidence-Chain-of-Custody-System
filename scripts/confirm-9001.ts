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

  console.log("Simulating confirmReceipt for ITEM-9001 from:", targetAddress);

  const proofCid = "QmConditionPhotoProofLedgerNano9001";
  const note = "Hardware wallet received at Lab 302. Intact tamper seal inspected.";

  try {
    const tx = await contract.confirmReceipt(
      "ITEM-9001",
      proofCid,
      note
    );
    console.log("Tx sent! Hash:", tx.hash);
    const receipt = await tx.wait();
    console.log("SUCCESS! Block:", receipt.blockNumber);
  } catch (err: any) {
    console.error("REVERTED! Error:", err);
  }
}

main().catch(console.error);
