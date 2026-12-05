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

  console.log("Simulating confirmReceipt from 0x4a7a...");
  const tx = await contract.confirmReceipt.staticCall(
    "ITEM-2855",
    "QmTestProofConditionHash123",
    "Seal intact upon receipt"
  );
  console.log("staticCall succeeded! Return value:", tx);
}

main().catch((err) => {
  console.error("staticCall failed:", err.message);
});
