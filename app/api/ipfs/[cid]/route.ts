import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const LOCAL_IPFS_DIR = path.join(process.cwd(), "public", "ipfs-mock");

export async function GET(
  req: NextRequest,
  { params }: { params: { cid: string } }
) {
  try {
    const { cid } = params;

    if (!cid) {
      return NextResponse.json({ error: "CID parameter is required" }, { status: 400 });
    }

    // 1. Check local cache first
    const filePath = path.join(LOCAL_IPFS_DIR, cid);
    const metaPath = path.join(LOCAL_IPFS_DIR, `${cid}.meta.json`);

    if (fs.existsSync(filePath)) {
      const fileBuffer = fs.readFileSync(filePath);
      let contentType = "application/octet-stream";

      if (fs.existsSync(metaPath)) {
        try {
          const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
          if (meta.contentType) contentType = meta.contentType;
        } catch {}
      } else {
        // Simple heuristic
        if (fileBuffer.toString("utf-8", 0, 1) === "{" || fileBuffer.toString("utf-8", 0, 1) === "[") {
          contentType = "application/json";
        }
      }

      return new NextResponse(fileBuffer, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-IPFS-Source": "local-cache",
        },
      });
    }

    // 2. Fetch from Pinata Gateway or Public IPFS Gateway
    const gateway = process.env.NEXT_PUBLIC_PINATA_GATEWAY || "https://gateway.pinata.cloud/ipfs/";
    const gatewayUrl = `${gateway.replace(/\/$/, "")}/${cid}`;

    const headers: Record<string, string> = {};
    if (process.env.PINATA_GATEWAY_TOKEN) {
      headers["x-pinata-gateway-token"] = process.env.PINATA_GATEWAY_TOKEN;
    }

    const gatewayRes = await fetch(gatewayUrl, { headers });

    if (!gatewayRes.ok) {
      // Fallback to ipfs.io if Pinata gateway fails
      const fallbackUrl = `https://ipfs.io/ipfs/${cid}`;
      const fallbackRes = await fetch(fallbackUrl);
      if (!fallbackRes.ok) {
        return NextResponse.json(
          { error: `Content for CID ${cid} not found on local or remote IPFS gateways` },
          { status: 404 }
        );
      }
      const data = await fallbackRes.arrayBuffer();
      return new NextResponse(data, {
        headers: {
          "Content-Type": fallbackRes.headers.get("content-type") || "application/octet-stream",
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-IPFS-Source": "public-ipfs-fallback",
        },
      });
    }

    const data = await gatewayRes.arrayBuffer();
    return new NextResponse(data, {
      headers: {
        "Content-Type": gatewayRes.headers.get("content-type") || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-IPFS-Source": "pinata-gateway",
      },
    });
  } catch (error: any) {
    console.error(`Error resolving CID ${params.cid}:`, error);
    return NextResponse.json({ error: error.message || "Failed to resolve CID" }, { status: 500 });
  }
}
