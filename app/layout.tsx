import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { WalletProvider } from "../components/wallet/WalletContext";
import { Navbar } from "../components/Navbar";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Digital Evidence Chain of Custody | EVM Forensic Ledger",
  description:
    "Decentralized, cryptographically verifiable Digital Evidence Chain of Custody with client-side AES-256 encryption, IPFS storage, and mandatory proof-of-condition verification.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased selection:bg-blue-600 selection:text-white`}>
        <WalletProvider>
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {children}
          </main>
          <footer className="border-t border-slate-900 bg-slate-950/80 py-6 text-center text-xs text-slate-500 font-mono">
            EVM Forensic Chain of Custody System • OpenZeppelin RBAC • Pinata IPFS • AES-256
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
