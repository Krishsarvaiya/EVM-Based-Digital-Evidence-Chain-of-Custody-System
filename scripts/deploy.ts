import hre from "hardhat";
import fs from "fs";
import path from "path";

const { ethers } = hre;

async function main() {
  console.log("---------------------------------------------------------");
  console.log("Starting EvidenceChainOfCustody Smart Contract Deployment");
  console.log("---------------------------------------------------------");

  const [deployer, account1, account2, account3] = await ethers.getSigners();
  console.log("Deployer address:", deployer.address);
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Deployer balance:", ethers.formatEther(balance), "ETH");

  const Factory = await ethers.getContractFactory("EvidenceChainOfCustody");
  const contract = await Factory.deploy();
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  console.log("EvidenceChainOfCustody deployed successfully to:", contractAddress);

  // Setup default roles for local development if available
  const OFFICER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("OFFICER_ROLE"));
  const CUSTODIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("CUSTODIAN_ROLE"));
  const AUDITOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("AUDITOR_ROLE"));

  if (account1 && account2) {
    console.log("Configuring initial development roles...");
    // Deployer already has ADMIN, OFFICER, AUDITOR
    // Let's grant account1 OFFICER_ROLE (Investigating Officer)
    await contract.grantRole(OFFICER_ROLE, account1.address);
    console.log(`Granted OFFICER_ROLE to Account 1: ${account1.address}`);

    // Let's grant account2 CUSTODIAN_ROLE (Custodian)
    await contract.grantRole(CUSTODIAN_ROLE, account2.address);
    console.log(`Granted CUSTODIAN_ROLE to Account 2: ${account2.address}`);

    if (account3) {
      await contract.grantRole(AUDITOR_ROLE, account3.address);
      console.log(`Granted AUDITOR_ROLE to Account 3: ${account3.address}`);
    }
  }

  // Get Contract Artifact ABI
  const artifactPath = path.join(
    process.cwd(),
    "artifacts/contracts/EvidenceChainOfCustody.sol/EvidenceChainOfCustody.json"
  );

  let abi = [];
  if (fs.existsSync(artifactPath)) {
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf-8"));
    abi = artifact.abi;
  }

  // Save deployment metadata to frontend lib directory
  const outputDir = path.join(process.cwd(), "lib/blockchain");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const deploymentData = {
    address: contractAddress,
    deployer: deployer.address,
    network: hre.network.name,
    chainId: (await ethers.provider.getNetwork()).chainId.toString(),
    deployedAt: new Date().toISOString(),
    abi: abi,
  };

  const outputPath = path.join(outputDir, "contractConfig.json");
  fs.writeFileSync(outputPath, JSON.stringify(deploymentData, null, 2));
  console.log(`Deployment config saved to: ${outputPath}`);
  console.log("Deployment complete.");
}

main().catch((error) => {
  console.error("Deployment failed:", error);
  process.exitCode = 1;
});
