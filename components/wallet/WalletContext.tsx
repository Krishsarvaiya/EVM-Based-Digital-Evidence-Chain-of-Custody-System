"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { BrowserProvider, ethers } from "ethers";
import { fetchUserRoles, EXPECTED_CHAIN_ID } from "../../lib/blockchain/client";
import { UserRoles } from "../../lib/types";

interface WalletContextType {
  address: string | null;
  isConnected: boolean;
  chainId: number | null;
  isCorrectNetwork: boolean;
  roles: UserRoles;
  isLoading: boolean;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  refreshRoles: () => Promise<void>;
  switchNetwork: () => Promise<void>;
}

const defaultRoles: UserRoles = {
  isAdmin: false,
  isOfficer: false,
  isCustodian: false,
  isAuditor: false,
  rawAddress: "",
};

const WalletContext = createContext<WalletContextType>({
  address: null,
  isConnected: false,
  chainId: null,
  isCorrectNetwork: false,
  roles: defaultRoles,
  isLoading: true,
  connectWallet: async () => {},
  disconnectWallet: () => {},
  refreshRoles: async () => {},
  switchNetwork: async () => {},
});

export const useWallet = () => useContext(WalletContext);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [roles, setRoles] = useState<UserRoles>(defaultRoles);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const isCorrectNetwork = chainId === EXPECTED_CHAIN_ID;

  const loadAccountData = async (account: string, provider: BrowserProvider) => {
    try {
      const net = await provider.getNetwork();
      const currentChain = Number(net.chainId);
      setChainId(currentChain);
      setAddress(account);

      if (currentChain === EXPECTED_CHAIN_ID) {
        const userRoles = await fetchUserRoles(account);
        setRoles(userRoles);
      } else {
        setRoles({ ...defaultRoles, rawAddress: account });
      }
    } catch (err) {
      console.error("Error loading account data:", err);
    }
  };

  const checkConnection = async () => {
    setIsLoading(true);
    if (typeof window !== "undefined" && (window as any).ethereum) {
      try {
        const provider = new BrowserProvider((window as any).ethereum);
        const accounts = await provider.send("eth_accounts", []);
        if (accounts.length > 0) {
          await loadAccountData(accounts[0], provider);
        }
      } catch (err) {
        console.error("Connection check failed:", err);
      }
    }
    setIsLoading(false);
  };

  useEffect(() => {
    checkConnection();

    if (typeof window !== "undefined" && (window as any).ethereum) {
      const ethereum = (window as any).ethereum;

      const handleAccountsChanged = (accounts: string[]) => {
        if (accounts.length === 0) {
          disconnectWallet();
        } else {
          const provider = new BrowserProvider(ethereum);
          loadAccountData(accounts[0], provider);
        }
      };

      const handleChainChanged = () => {
        window.location.reload();
      };

      ethereum.on("accountsChanged", handleAccountsChanged);
      ethereum.on("chainChanged", handleChainChanged);

      return () => {
        if (ethereum.removeListener) {
          ethereum.removeListener("accountsChanged", handleAccountsChanged);
          ethereum.removeListener("chainChanged", handleChainChanged);
        }
      };
    }
  }, []);

  const getEthereumProvider = (): any => {
    if (typeof window === "undefined") return null;
    let eth = (window as any).ethereum;
    if (eth?.providers && Array.isArray(eth.providers)) {
      eth = eth.providers.find((p: any) => p.isMetaMask) || eth.providers[0];
    }
    return eth;
  };

  const connectWallet = async () => {
    let ethereum = getEthereumProvider();
    
    // In case the provider script is injected slightly after initial click
    if (!ethereum) {
      await new Promise((res) => setTimeout(res, 300));
      ethereum = getEthereumProvider();
    }

    if (!ethereum) {
      alert("No EVM wallet detected yet. Please refresh the page (press F5 or Ctrl+R) so MetaMask can inject into this tab.");
      return;
    }
    try {
      setIsLoading(true);
      const provider = new BrowserProvider(ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      if (accounts.length > 0) {
        await loadAccountData(accounts[0], provider);
      }
    } catch (err: any) {
      console.error("Wallet connection error:", err);
      alert(err.message || "Failed to connect wallet.");
    } finally {
      setIsLoading(false);
    }
  };

  const disconnectWallet = () => {
    setAddress(null);
    setChainId(null);
    setRoles(defaultRoles);
  };

  const refreshRoles = async () => {
    if (address && isCorrectNetwork) {
      const r = await fetchUserRoles(address);
      setRoles(r);
    }
  };

  const switchNetwork = async () => {
    if (typeof window === "undefined" || !(window as any).ethereum) return;
    try {
      await (window as any).ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: `0x${EXPECTED_CHAIN_ID.toString(16)}` }],
      });
    } catch (switchError: any) {
      if (switchError.code === 4902) {
        await (window as any).ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: `0x${EXPECTED_CHAIN_ID.toString(16)}`,
              chainName: "Hardhat Localhost",
              rpcUrls: ["http://127.0.0.1:8545"],
              nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
            },
          ],
        });
      }
    }
  };

  return (
    <WalletContext.Provider
      value={{
        address,
        isConnected: !!address,
        chainId,
        isCorrectNetwork,
        roles,
        isLoading,
        connectWallet,
        disconnectWallet,
        refreshRoles,
        switchNetwork,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}
