import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const MAX_JSON_SIZE = 5 * 1024 * 1024; // 5 MB max for JSON metadata
const LOCAL_IPFS_DIR = path.join(process.cwd(), "public", "ipfs-mock");

function ensureDir(dirPath: string) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function computeCID(buffer: Buffer): string {
  const hash = crypto.createHash("sha256").update(buffer).digest();
  const multihash = Buffer.concat([Buffer.from([0x12, 0x20]), hash]);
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
    const body = await req.json();
    const { data, name } = body;

    if (!data || typeof data !== "object") {
      return NextResponse.json({ error: "Invalid payload: JSON object required" }, { status: 400 });
    }

    const jsonString = JSON.stringify(data, null, 2);
    const buffer = Buffer.from(jsonString, "utf-8");

    if (buffer.length > MAX_JSON_SIZE) {
      return NextResponse.json({ error: "JSON metadata exceeds 5MB size limit" }, { status: 413 });
    }

    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

    const pinataJwt = process.env.PINATA_JWT;
    const pinataApiKey = process.env.PINATA_API_KEY;
    const pinataSecretKey = process.env.PINATA_SECRET_API_KEY;

    // 1. If Pinata credentials exist, pin JSON to Pinata
    if (pinataJwt || (pinataApiKey && pinataSecretKey)) {
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (pinataJwt) {
          headers["Authorization"] = `Bearer ${pinataJwt}`;
        } else {
          headers["pinata_api_key"] = pinataApiKey!;
          headers["pinata_secret_api_key"] = pinataSecretKey!;
        }

        const pinataRes = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
          method: "POST",
          headers,
          body: JSON.stringify({
            pinataContent: data,
            pinataMetadata: {
              name: name || "metadata.json",
              keyvalues: {
                sha256,
                uploadedAt: new Date().toISOString(),
              },
            },
          }),
        });

        if (pinataRes.ok) {
          const pinataData = await pinataRes.json();
          return NextResponse.json({
            cid: pinataData.IpfsHash,
            size: buffer.length,
            sha256,
            url: `/api/ipfs/${pinataData.IpfsHash}`,
            source: "pinata",
          });
        }
        console.warn("Pinata pinJSONToIPFS non-200, falling back to local IPFS cache:", await pinataRes.text());
      } catch (pinataErr) {
        console.warn("Error calling Pinata API, falling back to local verified IPFS:", pinataErr);
      }
    }

    // 2. Deterministic Local IPFS fallback
    ensureDir(LOCAL_IPFS_DIR);
    const cid = computeCID(buffer);
    const filePath = path.join(LOCAL_IPFS_DIR, cid);
    const metaPath = path.join(LOCAL_IPFS_DIR, `${cid}.meta.json`);

    fs.writeFileSync(filePath, buffer);
    fs.writeFileSync(
      metaPath,
      JSON.stringify(
        {
          cid,
          name: name || "metadata.json",
          contentType: "application/json",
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
    console.error("IPFS JSON upload error:", error);
    return NextResponse.json({ error: error.message || "Failed to upload JSON to IPFS" }, { status: 500 });
  }
}
