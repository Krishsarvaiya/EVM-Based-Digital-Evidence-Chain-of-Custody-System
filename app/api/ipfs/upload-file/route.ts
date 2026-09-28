import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs";
import path from "path";

// 50 MB Maximum evidence file payload
const MAX_FILE_SIZE = 50 * 1024 * 1024;

// Dangerous executable and script extensions forbidden in forensic vault
const FORBIDDEN_EXTENSIONS = new Set([
  ".exe", ".bat", ".cmd", ".sh", ".ps1", ".vbs", ".php", ".pl", ".cgi",
  ".py", ".msi", ".scr", ".com", ".pif", ".application", ".gadget"
]);

// In-memory / filesystem cache directory for offline development fallback
const LOCAL_IPFS_DIR = path.join(process.cwd(), "public", "ipfs-mock");

function ensureDir(dirPath: string) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

// Generate deterministic IPFS-style CID from buffer (CIDv0 Qm... style base58 multihash)
function computeCID(buffer: Buffer): string {
  const hash = crypto.createHash("sha256").update(buffer).digest();
  // multihash header: 0x12 (sha2-256), 0x20 (32 bytes length)
  const multihash = Buffer.concat([Buffer.from([0x12, 0x20]), hash]);
  
  // Base58 encoder for multihash
  const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let num = BigInt("0x" + multihash.toString("hex"));
  let encoded = "";
  while (num > 0n) {
    const remainder = num % 58n;
    num = num / 58n;
    encoded = ALPHABET[Number(remainder)] + encoded;
  }
  for (let i = 0; i < multihash.length && multihash[i] === 0; i++) {
    encoded = "1" + encoded;
  }
  return encoded || "QmEmptyHash";
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided in form data" }, { status: 400 });
    }

    // 1. File size validation
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File exceeds maximum allowed forensic upload size of 50 MB (${(file.size / (1024 * 1024)).toFixed(1)} MB provided)` },
        { status: 413 }
      );
    }

    // 2. File extension security check
    const fileName = file.name || "evidence.jpg";
    const ext = path.extname(fileName).toLowerCase();
    if (FORBIDDEN_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: `Executable or script file type '${ext}' is strictly prohibited in forensic evidence intake.` },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Compute cryptographic SHA-256 digest of payload
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

    const pinataJwt = process.env.PINATA_JWT;
    const pinataApiKey = process.env.PINATA_API_KEY;
    const pinataSecretKey = process.env.PINATA_SECRET_API_KEY;

    // 3. If Pinata credentials exist, upload to Pinata API
    if (pinataJwt || (pinataApiKey && pinataSecretKey)) {
      try {
        const pinataFormData = new FormData();
        const blob = new Blob([buffer], { type: file.type || "application/octet-stream" });
        pinataFormData.append("file", blob, fileName);

        const pinataMetadata = JSON.stringify({
          name: fileName,
          keyvalues: {
            uploadedAt: new Date().toISOString(),
            type: "evidence_media",
            sha256,
          },
        });
        pinataFormData.append("pinataMetadata", pinataMetadata);

        const headers: Record<string, string> = {};
        if (pinataJwt) {
          headers["Authorization"] = `Bearer ${pinataJwt}`;
        } else {
          headers["pinata_api_key"] = pinataApiKey!;
          headers["pinata_secret_api_key"] = pinataSecretKey!;
        }

        const pinataRes = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
          method: "POST",
          headers,
          body: pinataFormData,
        });

        if (pinataRes.ok) {
          const pinataData = await pinataRes.json();
          return NextResponse.json({
            cid: pinataData.IpfsHash,
            size: pinataData.PinSize,
            sha256,
            url: `/api/ipfs/${pinataData.IpfsHash}`,
            source: "pinata",
          });
        }
        console.warn("Pinata upload returned non-200, falling back to local IPFS cache:", await pinataRes.text());
      } catch (pinataErr) {
        console.warn("Error calling Pinata API, falling back to local verified IPFS storage:", pinataErr);
      }
    }

    // 4. Deterministic Local IPFS fallback storage
    ensureDir(LOCAL_IPFS_DIR);
    const cid = computeCID(buffer);
    const metaPath = path.join(LOCAL_IPFS_DIR, `${cid}.meta.json`);
    const filePath = path.join(LOCAL_IPFS_DIR, cid);

    fs.writeFileSync(filePath, buffer);
    fs.writeFileSync(
      metaPath,
      JSON.stringify(
        {
          cid,
          name: fileName,
          contentType: file.type || "application/octet-stream",
          size: buffer.length,
          sha256,
          timestamp: Date.now(),
        },
        null,
        2
      )
    );

    return NextResponse.json({
      cid,
      size: buffer.length,
      sha256,
      url: `/api/ipfs/${cid}`,
      source: "local-ipfs",
    });
  } catch (error: any) {
    console.error("IPFS file upload error:", error);
    return NextResponse.json({ error: error.message || "Failed to upload file to IPFS" }, { status: 500 });
  }
}
