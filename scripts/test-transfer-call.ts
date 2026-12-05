import hre from "hardhat";

const { ethers } = hre;

async function main() {
  const targetAddress = "0x4a7a0f1fc2c7c02c53262cbf1c813170faad4f2b";
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  
  // Impersonate the user's account to test exact call
  await hre.network.provider.request({
    method: "hardhat_impersonateAccount",
    params: [targetAddress],
  });

  const impersonatedSigner = await ethers.getSigner(targetAddress);
  const contract = await ethers.getContractAt("EvidenceChainOfCustody", contractAddress, impersonatedSigner);

  console.log("Testing requestCustodyTransfer('ITEM-2855') from:", targetAddress);

  const CUSTODIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("CUSTODIAN_ROLE"));
  console.log("hasRole CUSTODIAN_ROLE:", await contract.hasRole(CUSTODIAN_ROLE, targetAddress));
  
  const balance = await ethers.provider.getBalance(targetAddress);
  console.log("Balance:", ethers.formatEther(balance), "ETH");

  const evidence = await contract.getEvidence("ITEM-2855");
  console.log("Evidence ITEM-2855 exists. Status:", evidence.status, "Current custodian:", evidence.currentCustodian);

  try {
    const tx = await contract.requestCustodyTransfer("ITEM-2855");
    const receipt = await tx.wait();
    console.log("SUCCESS! Transaction hash:", receipt.hash);
  } catch (err: any) {
    console.error("Call failed with error:", err.message);
  }
}

main().catch(console.error);
