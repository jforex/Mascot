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

  // Polls for the transaction the challenge just created. The W3SSdk's
  // execute() callback for CREATE_TRANSACTION challenges (what contract
  // executions are) only ever resolves with { type, status } — no txHash is
  // included, unlike SIGN_TRANSACTION's result shape — so the real
  // transaction has to be looked up separately once the PIN step completes.
  async function pollLatestTransaction(userToken: string): Promise<string | undefined> {
    const TERMINAL_OK = new Set(["COMPLETE", "CONFIRMED", "SENT"]);
    const TERMINAL_FAIL = new Set(["FAILED", "CANCELLED", "DENIED"]);
    for (let i = 0; i < 20; i++) {
      const r = await fetch("/api/provider/latest-transaction", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userToken }),
      });
      const data = await r.json();
      if (data.state && TERMINAL_FAIL.has(data.state)) {
        throw new Error(`Transaction ${data.state.toLowerCase()}`);
      }
      if (data.txHash && data.state && TERMINAL_OK.has(data.state)) {
        return data.txHash;
      }
      await new Promise((res) => setTimeout(res, 1500));
    }
    throw new Error("Timed out waiting for the transaction to confirm");
  }

  // Runs a contract write through the provider's own Circle wallet: request
  // a challenge server-side, then have the client SDK execute it (prompts
  // for the PIN), then poll for the resulting transaction. Resolves with the
  // tx hash on success, rejects on failure — callers wrap this in their own
  // busy/status state.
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

        sdkRef.current.execute(data.challengeId, async (err: any, result: any) => {
          if (err) return reject(new Error(err.message));
          if (result?.status && result.status !== "COMPLETE") {
            return reject(new Error(`PIN challenge ${String(result.status).toLowerCase()}`));
          }
          try {
            resolve(await pollLatestTransaction(userToken));
          } catch (e: any) {
            reject(e);
          }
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
