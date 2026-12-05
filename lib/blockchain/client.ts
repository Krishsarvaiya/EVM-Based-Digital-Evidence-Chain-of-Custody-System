import { ethers, BrowserProvider, Contract, JsonRpcSigner, formatUnits } from "ethers";
import contractConfig from "./contractConfig.json";
import { CustodyRecord, CustodyStatus, EvidenceOnChain, UserRoles } from "../types";

export const OFFICER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("OFFICER_ROLE"));
export const CUSTODIAN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("CUSTODIAN_ROLE"));
export const AUDITOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("AUDITOR_ROLE"));
export const DEFAULT_ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000";

export const EXPECTED_CHAIN_ID = parseInt(
  process.env.NEXT_PUBLIC_CHAIN_ID || "31337",
  10
);

export const CHAIN_NAME =
  process.env.NEXT_PUBLIC_CHAIN_NAME ||
  (EXPECTED_CHAIN_ID === 31337 ? "Hardhat Localhost" : `EVM Network (${EXPECTED_CHAIN_ID})`);

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";
export const EXPLORER_URL = process.env.NEXT_PUBLIC_EXPLORER_URL || "";
export const CURRENCY_SYMBOL = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || "ETH";

export function getContractAddress(): string {
  return (
    process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ||
    contractConfig.address ||
    "0x5FbDB2315678afecb367f032d93F642f64180aa3"
  );
}

export function getInjectedEthereum(): any {
  if (typeof window === "undefined") return null;
  let eth = (window as any).ethereum;
  if (eth?.providers && Array.isArray(eth.providers)) {
    eth = eth.providers.find((p: any) => p.isMetaMask) || eth.providers[0];
  }
  return eth;
}

/**
 * Returns a read-only provider (injected or JSON-RPC fallback)
 */
export function getReadOnlyProvider(): ethers.Provider {
  const eth = getInjectedEthereum();
  if (eth) {
    return new BrowserProvider(eth);
  }
  return new ethers.JsonRpcProvider(RPC_URL);
}

/**
 * Returns browser provider and signer
 */
export async function getSigner(): Promise<{ provider: BrowserProvider; signer: JsonRpcSigner }> {
  const eth = getInjectedEthereum();
  if (!eth) {
    throw new Error("No EVM wallet detected. Please install or enable MetaMask.");
  }

  const provider = new BrowserProvider(eth);
  const network = await provider.getNetwork();
  const currentChainId = Number(network.chainId);

  if (currentChainId !== EXPECTED_CHAIN_ID) {
    // Attempt switch
    try {
      await (window as any).ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: `0x${EXPECTED_CHAIN_ID.toString(16)}` }],
      });
    } catch (switchError: any) {
      // Chain not added to wallet
      if (switchError.code === 4902) {
        await (window as any).ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: `0x${EXPECTED_CHAIN_ID.toString(16)}`,
              chainName: CHAIN_NAME,
              rpcUrls: [RPC_URL],
              nativeCurrency: { name: CURRENCY_SYMBOL, symbol: CURRENCY_SYMBOL, decimals: 18 },
              blockExplorerUrls: EXPLORER_URL ? [EXPLORER_URL] : undefined,
            },
          ],
        });
      } else {
        throw new Error(
          `Wrong Network! Connected to Chain ID ${currentChainId}. Please switch to ${CHAIN_NAME} (Chain ID ${EXPECTED_CHAIN_ID}).`
        );
      }
    }
  }

  const signer = await provider.getSigner();
  return { provider, signer };
}

/**
 * Returns contract instance with signer or read-only provider
 */
export async function getContract(withSigner: boolean = false): Promise<Contract> {
  const address = getContractAddress();
  const abi = contractConfig.abi;

  if (withSigner) {
    const { signer } = await getSigner();
    return new Contract(address, abi, signer);
  } else {
    const provider = getReadOnlyProvider();
    return new Contract(address, abi, provider);
  }
}

/**
 * Checks all roles for a given account from the smart contract
 */
export async function fetchUserRoles(accountAddress: string): Promise<UserRoles> {
  if (!accountAddress || !ethers.isAddress(accountAddress)) {
    return {
      isAdmin: false,
      isOfficer: false,
      isCustodian: false,
      isAuditor: false,
      rawAddress: "",
    };
  }

  try {
    const contract = await getContract(false);
    const [isAdmin, isOfficer, isCustodian, isAuditor] = await Promise.all([
      contract.hasRole(DEFAULT_ADMIN_ROLE, accountAddress),
      contract.hasRole(OFFICER_ROLE, accountAddress),
      contract.hasRole(CUSTODIAN_ROLE, accountAddress),
      contract.hasRole(AUDITOR_ROLE, accountAddress),
    ]);

    return {
      isAdmin,
      isOfficer,
      isCustodian,
      isAuditor,
      rawAddress: accountAddress,
    };
  } catch (error) {
    console.error("Error fetching user roles:", error);
    return {
      isAdmin: false,
      isOfficer: false,
      isCustodian: false,
      isAuditor: false,
      rawAddress: accountAddress,
    };
  }
}

/**
 * Humanizes blockchain / contract error messages
 */
export function parseBlockchainError(error: any): string {
  if (!error) return "An unknown error occurred.";

  const msg = error.message || error.toString();

  if (msg.includes("user rejected action") || msg.includes("ACTION_REJECTED")) {
    return "Transaction was cancelled or rejected by user in wallet.";
  }
  if (msg.includes("Evidence ID already exists")) {
    return "This Evidence ID is already registered on the blockchain ledger.";
  }
  if (msg.includes("Evidence ID cannot be empty")) {
    return "Evidence ID cannot be empty.";
  }
  if (msg.includes("Evidence not available for transfer")) {
    return "Evidence is not in CheckedIn state and cannot be transferred right now.";
  }
  if (msg.includes("Caller already current custodian")) {
    return "You are already the current custodian of this evidence.";
  }
  if (msg.includes("Unauthorized approval")) {
    return "You do not have permission to approve this transfer (must be assigned IO, current custodian, or Admin).";
  }
  if (msg.includes("No pending transfer request to approve")) {
    return "There is no pending transfer request for this evidence item.";
  }
  if (msg.includes("Transfer has not been approved")) {
    return "The custody transfer must be approved by the officer before receipt can be confirmed.";
  }
  if (msg.includes("Sender is not designated pending custodian")) {
    return "You are not the designated pending custodian for this approved transfer.";
  }
  if (msg.includes("Proof-of-condition IPFS CID is mandatory")) {
    return "A valid proof-of-condition photograph CID is required to confirm custody receipt.";
  }
  if (msg.includes("AccessControlUnauthorizedAccount")) {
    return "Your wallet does not hold the required cryptographic role for this action.";
  }
  if (msg.includes("insufficient funds")) {
    return "Insufficient native gas funds in your wallet to execute this transaction.";
  }
  if (error.reason) {
    return error.reason;
  }
  return msg.split("(")[0].trim() || msg;
}
