import hre from "hardhat";

const { ethers } = hre;

async function main() {
  const target = "0x4a7a0f1fc2c7c02c53262cbf1c813170faad4f2b";
  const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const contract = await ethers.getContractAt("EvidenceChainOfCustody", contractAddress);

  const CUSTODIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("CUSTODIAN_ROLE"));
  const OFFICER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("OFFICER_ROLE"));
  const DEFAULT_ADMIN = "0x0000000000000000000000000000000000000000000000000000000000000000";

  console.log("Target:", target);
  console.log("isCustodian:", await contract.hasRole(CUSTODIAN_ROLE, target));
  console.log("isOfficer:", await contract.hasRole(OFFICER_ROLE, target));
  console.log("isAdmin:", await contract.hasRole(DEFAULT_ADMIN, target));

  // Let's also check deployer
  const [deployer] = await ethers.getSigners();
  console.log("\nDeployer:", deployer.address);
  console.log("Deployer isCustodian:", await contract.hasRole(CUSTODIAN_ROLE, deployer.address));
  console.log("Deployer isOfficer:", await contract.hasRole(OFFICER_ROLE, deployer.address));
  console.log("Deployer isAdmin:", await contract.hasRole(DEFAULT_ADMIN, deployer.address));
}

main().catch(console.error);
