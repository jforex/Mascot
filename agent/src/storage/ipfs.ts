// Upload the damage photo to IPFS via Pinata, and compute the keccak256 hash that
// gets anchored on-chain. The raw image lives on IPFS; only its hash is on-chain
// (reuse-proof). The CID links the on-chain record to the file.
import { keccak256 } from "viem";

export interface StoredImage {
  cid: string;             // IPFS content identifier
  gatewayUrl: string;      // https link to view it
  imageHash: `0x${string}`; // keccak256 of the raw bytes — anchored on-chain
}

export async function uploadImage(bytes: Buffer, filename = "claim.jpg"): Promise<StoredImage> {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) throw new Error("Missing PINATA_JWT");

  // keccak256 of the raw image bytes — this is the reuse-proof fingerprint.
  const imageHash = keccak256(new Uint8Array(bytes));

  const form = new FormData();
  const blob = new Blob([new Uint8Array(bytes)]);
  form.append("file", blob, filename);

  const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}` },
    body: form,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Pinata ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const cid = data.IpfsHash as string;

  return {
    cid,
    gatewayUrl: `https://gateway.pinata.cloud/ipfs/${cid}`,
    imageHash,
  };
}
