import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "../components/wallet/WalletContext";
import { AppShell } from "../components/AppShell";

export const metadata: Metadata = {
  title: "EvidenceChain | Digital Evidence Chain of Custody",
  description:
    "Cryptographically verifiable Digital Evidence Chain of Custody with client-side AES-256 encryption, IPFS storage, and proof-of-condition verification.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>
          <AppShell>{children}</AppShell>
        </WalletProvider>
      </body>
    </html>
  );
}
