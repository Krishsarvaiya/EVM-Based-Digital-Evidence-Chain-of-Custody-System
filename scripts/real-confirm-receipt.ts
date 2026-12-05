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

  console.log("Attempting real confirmReceipt transaction from 0x4a7a...");
  try {
    const tx = await contract.confirmReceipt(
      "ITEM-2855",
      "QmTestProofConditionHash123",
      "Forensic tamper seals inspected and verified intact upon laboratory intake."
    );
    console.log("Transaction sent! Hash:", tx.hash);
    const receipt = await tx.wait();
    console.log("CONFIRM RECEIPT SUCCESS! Block number:", receipt.blockNumber);
  } catch (err: any) {
    console.error("CONFIRM RECEIPT REVERTED:", err);
  }
}

main().catch(console.error);
