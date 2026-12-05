import hre from "hardhat";

const { ethers } = hre;

async function main() {
  const targetAddress = "0x4a7a0f1fc2c7c02c53262cbf1c813170faad4f2b";
  const [deployer] = await ethers.getSigners();
  
  console.log("Deployer:", deployer.address);
  console.log(`Checking and setting up user account: ${targetAddress}`);

  // 1. Send 100 ETH to this account so they have plenty of gas
  const balanceBefore = await ethers.provider.getBalance(targetAddress);
  console.log(`Balance before: ${ethers.formatEther(balanceBefore)} ETH`);

  if (balanceBefore < ethers.parseEther("1.0")) {
    const tx = await deployer.sendTransaction({
      to: targetAddress,
      value: ethers.parseEther("50.0"),
    });
    await tx.wait();
    console.log("Transferred 50 ETH to target account for gas!");
  }

  // 2. Grant CUSTODIAN_ROLE on the deployed contract
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const contract = await ethers.getContractAt("EvidenceChainOfCustody", contractAddress);

  const CUSTODIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("CUSTODIAN_ROLE"));
  const hasRole = await contract.hasRole(CUSTODIAN_ROLE, targetAddress);

  if (!hasRole) {
    const grantTx = await contract.grantRole(CUSTODIAN_ROLE, targetAddress);
    await grantTx.wait();
    console.log(`Granted CUSTODIAN_ROLE to ${targetAddress} successfully!`);
  } else {
    console.log(`${targetAddress} already has CUSTODIAN_ROLE!`);
  }

  const balanceAfter = await ethers.provider.getBalance(targetAddress);
  console.log(`Balance after: ${ethers.formatEther(balanceAfter)} ETH`);
}

main().catch((err) => {
  console.error("Setup error:", err);
  process.exitCode = 1;
});
