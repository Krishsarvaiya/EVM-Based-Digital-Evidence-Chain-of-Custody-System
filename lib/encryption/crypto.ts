import CryptoJS from "crypto-js";
import { SensitiveDetails } from "../types";

/**
 * Encrypts sensitive metadata object into an AES-256 ciphertext string.
 * @param details Sensitive metadata payload
 * @param secretKey User-provided symmetric passphrase (minimum 8 characters)
 */
export function encryptMetadata(
  details: SensitiveDetails,
  secretKey: string
): string {
  if (!secretKey || secretKey.trim().length < 8) {
    throw new Error(
      "A secure encryption passphrase of at least 8 characters is required."
    );
  }
  const jsonString = JSON.stringify(details);
  const ciphertext = CryptoJS.AES.encrypt(jsonString, secretKey.trim()).toString();
  return ciphertext;
}

/**
 * Decrypts AES-256 ciphertext string into the sensitive details object.
 * @param ciphertext AES-256 encrypted string
 * @param secretKey User-provided symmetric passphrase
 */
export function decryptMetadata(
  ciphertext: string,
  secretKey: string
): SensitiveDetails {
  if (!secretKey || secretKey.trim().length === 0) {
    throw new Error("A decryption passphrase is required to view sensitive metadata.");
  }
  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, secretKey.trim());
    const decryptedText = bytes.toString(CryptoJS.enc.Utf8);
    if (!decryptedText) {
      throw new Error("Invalid decryption key or corrupted ciphertext.");
    }
    return JSON.parse(decryptedText) as SensitiveDetails;
  } catch (err: any) {
    throw new Error(err.message || "Failed to decrypt metadata. Incorrect key provided.");
  }
}

/**
 * Computes SHA-256 cryptographic hash of a file or ArrayBuffer for forensic integrity verification.
 */
export async function computeSHA256(data: ArrayBuffer | Uint8Array | string): Promise<string> {
  let wordArray: CryptoJS.lib.WordArray;

  if (typeof data === "string") {
    wordArray = CryptoJS.enc.Utf8.parse(data);
  } else {
    const uint8Array = data instanceof Uint8Array ? data : new Uint8Array(data);
    const words: number[] = [];
    for (let i = 0; i < uint8Array.length; i += 4) {
      const word =
        ((uint8Array[i] || 0) << 24) |
        ((uint8Array[i + 1] || 0) << 16) |
        ((uint8Array[i + 2] || 0) << 8) |
        (uint8Array[i + 3] || 0);
      words.push(word);
    }
    wordArray = CryptoJS.lib.WordArray.create(words, uint8Array.length);
  }

  return CryptoJS.SHA256(wordArray).toString(CryptoJS.enc.Hex);
}
