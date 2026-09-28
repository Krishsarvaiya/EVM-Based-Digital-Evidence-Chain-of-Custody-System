/**
 * Client-side IPFS helper library
 * Routes uploads through Next.js server API routes to protect Pinata secrets.
 */

export interface IPFSUploadResponse {
  cid: string;
  size: number;
  url: string;
  source: "pinata" | "local-ipfs";
}

/**
 * Uploads a binary file or Blob to IPFS via the backend endpoint.
 */
export async function uploadFileToIPFS(
  file: File | Blob,
  fileName: string = "evidence-file.jpg"
): Promise<IPFSUploadResponse> {
  const formData = new FormData();
  formData.append("file", file, fileName);

  const response = await fetch("/api/ipfs/upload-file", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `IPFS file upload failed with status ${response.status}`);
  }

  return response.json();
}

/**
 * Uploads a JSON object (such as encrypted metadata) to IPFS.
 */
export async function uploadJSONToIPFS(
  jsonObject: Record<string, any>,
  name: string = "metadata.json"
): Promise<IPFSUploadResponse> {
  const response = await fetch("/api/ipfs/upload-json", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ data: jsonObject, name }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `IPFS JSON upload failed with status ${response.status}`);
  }

  return response.json();
}

/**
 * Resolves an IPFS CID to a viewable HTTP gateway URL.
 */
export function getIPFSGatewayUrl(cid: string): string {
  if (!cid) return "";
  // If it's already an HTTP URL, return as-is
  if (cid.startsWith("http://") || cid.startsWith("https://")) {
    return cid;
  }
  // Strip ipfs:// prefix if present
  const cleanCid = cid.replace("ipfs://", "").trim();

  // Return the API proxy route which resolves either from Pinata or local store
  return `/api/ipfs/${cleanCid}`;
}

/**
 * Fetches JSON metadata stored at an IPFS CID.
 */
export async function fetchIPFSJSON<T = any>(cid: string): Promise<T> {
  const url = getIPFSGatewayUrl(cid);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch IPFS document at ${cid}: ${response.statusText}`);
  }
  return response.json();
}
