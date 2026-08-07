"use client";

// Shared provider Circle-wallet session: email sign-in -> PIN -> wallet, plus
// a generic executeContract() for any vault/registry write. Every provider
// page (create-vault, policy, enroll, vault management) needs the same
// session and the same "POST for a challenge, then sdk.execute(challengeId)"
// dance, so it lives here once instead of copied four times. Mirrors
// app/claim/page.tsx's inline login+sendFunds pattern, generalized.
import { useState, useRef, useCallback } from "react";

export type ProviderStage = "login" | "creating" | "ready";

export interface ExecuteContractArgs {
  contractAddress: string;
  abiFunctionSignature: string;
  abiParameters: unknown[];
}

export function useProviderWallet() {
  const [stage, setStage] = useState<ProviderStage>("login");
  const [email, setEmail] = useState("");
  const [wallet, setWallet] = useState("");
  const [status, setStatus] = useState("");
  const sdkRef = useRef<any>(null);
  const tokenRef = useRef<{ userToken: string; encryptionKey: string } | null>(null);

  async function fetchWalletAddress(userToken: string) {
    const wr = await fetch("/api/provider/wallet", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userToken }),
    });
    return wr.json() as Promise<{ address?: string; walletId?: string; error?: string }>;
  }

  async function startLogin() {
    if (!email) return;
    setStage("creating");
    setStatus("Setting up your secure wallet…");
    try {
      const r = await fetch("/api/provider/user", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const { userToken, encryptionKey, error } = await r.json();
      if (error) throw new Error(error);
      tokenRef.current = { userToken, encryptionKey };

      const { W3SSdk } = await import("@circle-fin/w3s-pw-web-sdk");
      const sdk = new W3SSdk({ appSettings: { appId: process.env.NEXT_PUBLIC_CIRCLE_APP_ID! } });
      await sdk.getDeviceId(); // required or execute() silently fails
      sdk.setAuthentication({ userToken, encryptionKey });
      sdkRef.current = sdk;

      const w = await fetch("/api/provider/init-wallet", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userToken }),
      });
      const initData = await w.json();

      // Returning provider already has a wallet — skip PIN setup, go straight to ready.
      if (initData.error || !initData.challengeId) {
        const { address, error: walletError } = await fetchWalletAddress(userToken);
        if (address) { setWallet(address); setStage("ready"); setStatus(""); return; }
        throw new Error(initData.error || walletError || "Could not create or find wallet");
      }

      setStatus("Choose a PIN to secure your wallet…");
      sdk.execute(initData.challengeId, async (err: any) => {
        if (err) { setStatus("PIN setup failed: " + err.message); setStage("login"); return; }
        const { address } = await fetchWalletAddress(userToken);
        setWallet(address ?? "");
        setStage("ready");
        setStatus("");
      });
    } catch (e: any) {
      setStatus("Error: " + e.message);
      setStage("login");
    }
  }

  // Runs a contract write through the provider's own Circle wallet: request
  // a challenge server-side, then have the client SDK execute it (prompts
  // for the PIN). Resolves with the tx hash on success, rejects on failure —
  // callers wrap this in their own busy/status state.
  const executeContract = useCallback((args: ExecuteContractArgs): Promise<string | undefined> => {
    return new Promise(async (resolve, reject) => {
      if (!tokenRef.current || !sdkRef.current) return reject(new Error("Not signed in"));
      try {
        const { userToken } = tokenRef.current;
        const r = await fetch("/api/provider/contract-execute", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userToken, ...args }),
        });
        const data = await r.json();
        if (data.error) return reject(new Error(data.error));

        sdkRef.current.execute(data.challengeId, (err: any, result: any) => {
          if (err) return reject(new Error(err.message));
          resolve(result?.data?.txHash);
        });
      } catch (e: any) {
        reject(e);
      }
    });
  }, []);

  return {
    stage, email, setEmail, wallet, status, setStatus,
    startLogin, executeContract,
    userToken: () => tokenRef.current?.userToken ?? null,
  };
}
