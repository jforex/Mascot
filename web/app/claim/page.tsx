"use client";

import { useState, useRef, useEffect } from "react";

type Stage = "login" | "creating" | "ready" | "filing" | "result" | "wallet";
type ClaimMode = "verified" | "area";

export default function ClaimPortal() {
  const [stage, setStage] = useState<Stage>("login");
  const [email, setEmail] = useState("");
  const [wallet, setWallet] = useState("");
  const [status, setStatus] = useState("");
  const [outcome, setOutcome] = useState<any>(null);
  const sdkRef = useRef<any>(null);
  const tokenRef = useRef<{ userToken: string; encryptionKey: string } | null>(null);

  // Claim form fields
  const [policyId, setPolicyId] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [peril, setPeril] = useState("flood");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [imageBase64, setImageBase64] = useState("");
  const [imageMime, setImageMime] = useState("image/jpeg");
  const [mode, setMode] = useState<ClaimMode>("verified");
  const [modeLoading, setModeLoading] = useState(false);

  // Wallet view — balance + send, using the same Circle session established at login.
  const [balance, setBalance] = useState<string | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [balanceError, setBalanceError] = useState("");
  const [sendTo, setSendTo] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sendStatus, setSendStatus] = useState("");
  const [sendBusy, setSendBusy] = useState(false);
  const [sendTxRef, setSendTxRef] = useState<string | null>(null);
  const returnStageRef = useRef<Stage>("ready");

  async function startLogin() {
    if (!email) return;
    setStage("creating");
    setStatus("Setting up your secure wallet…");
    try {
      // 1. Backend: create user + token
      const r = await fetch("/api/claimer/user", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: email }),
      });
      const { userToken, encryptionKey, error } = await r.json();
      if (error) throw new Error(error);
      tokenRef.current = { userToken, encryptionKey };

      // 2. Load the Web SDK (client-only) and establish device session
      const { W3SSdk } = await import("@circle-fin/w3s-pw-web-sdk");
      const sdk = new W3SSdk({ appSettings: { appId: process.env.NEXT_PUBLIC_CIRCLE_APP_ID! } });
      await sdk.getDeviceId(); // required or execute() silently fails
      sdk.setAuthentication({ userToken, encryptionKey });
      sdkRef.current = sdk;

     // 3. Backend: init PIN + wallet -> challengeId
      const w = await fetch("/api/claimer/init-wallet", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userToken }),
      });
      const initData = await w.json();

      // Returning user already has a wallet — skip creation, fetch address, go to form.
      if (initData.error || !initData.challengeId) {
        const wr = await fetch("/api/claimer/wallet", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userToken }),
        });
        const { address } = await wr.json();
        if (address) {
          setWallet(address);
          setStage("ready");
          setStatus("");
          return;
        }
        throw new Error(initData.error || "Could not create or find wallet");
      }
      const challengeId = initData.challengeId;

      // 4. Client: user sets PIN via Circle's hosted UI
      setStatus("Choose a PIN to secure your wallet…");
      sdk.execute(challengeId, async (err: any) => {
        if (err) { setStatus("PIN setup failed: " + err.message); setStage("login"); return; }
        // 5. Fetch the new wallet address
        const wr = await fetch("/api/claimer/wallet", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userToken }),
        });
        const { address } = await wr.json();
        setWallet(address);
        setStage("ready");
        setStatus("");
      });
    } catch (e: any) {
      setStatus("Error: " + e.message);
      setStage("login");
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageMime(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => setImageBase64(String(reader.result).split(",")[1]);
    reader.readAsDataURL(file);
  }

  function useMyLocation() {
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(pos.coords.latitude.toFixed(4));
      setLng(pos.coords.longitude.toFixed(4));
    });
  }

  // Look up the policy's claim mode as soon as a full policyId is entered,
  // so the photo step can be hidden before the claimer gets to it. Debounced
  // since this fires on every keystroke while pasting/typing a 0x… id.
  useEffect(() => {
    if (!policyId || policyId.length < 10) return;
    const agentUrl = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";
    setModeLoading(true);
    const t = setTimeout(() => {
      fetch(`${agentUrl}/policy-mode/${policyId}`)
        .then((r) => r.json())
        .then((data) => { if (data.mode === "area" || data.mode === "verified") setMode(data.mode); })
        .catch(() => {}) // default stays "verified" — same behavior as before this feature existed
        .finally(() => setModeLoading(false));
    }, 400);
    return () => clearTimeout(t);
  }, [policyId]);

  async function fileClaim() {
    setStage("filing");
    setStatus(mode === "area"
      ? "Verifying the disaster for your location…"
      : "Verifying the disaster and assessing damage…");
    try {
      const agentUrl = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";
      const r = await fetch(`${agentUrl}/claim`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          policyId, identifier, peril, lat, lng, claimer: wallet,
          ...(mode === "verified" ? { imageBase64, imageMime } : {}),
        }),
      });
      const data = await r.json();
      setOutcome(data);
      setStage("result");
    } catch (e: any) {
      setStatus("Error: " + e.message);
      setStage("ready");
    }
  }

  async function openWallet(from: Stage) {
    returnStageRef.current = from;
    setStage("wallet");
    setSendStatus("");
    setSendTxRef(null);
    await refreshBalance();
  }

  async function refreshBalance() {
    if (!tokenRef.current) return;
    setBalanceLoading(true);
    setBalanceError("");
    try {
      const r = await fetch("/api/claimer/balance", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userToken: tokenRef.current.userToken }),
      });
      const data = await r.json();
      if (data.error) throw new Error(data.error);
      setBalance(data.balance);
    } catch (e: any) {
      setBalanceError(e.message);
    } finally {
      setBalanceLoading(false);
    }
  }

  async function sendFunds() {
    if (!tokenRef.current || !sdkRef.current || !sendTo || !sendAmount) return;
    setSendBusy(true);
    setSendStatus("Starting transfer…");
    setSendTxRef(null);
    try {
      const { userToken } = tokenRef.current;
      const r = await fetch("/api/claimer/transfer", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userToken, destinationAddress: sendTo, amount: sendAmount }),
      });
      const data = await r.json();
      if (data.error) throw new Error(data.error);

      setSendStatus("Confirm with your PIN…");
      sdkRef.current.execute(data.challengeId, async (err: any, result: any) => {
        if (err) {
          setSendStatus("Transfer failed: " + err.message);
          setSendBusy(false);
          return;
        }
        setSendStatus("Sent.");
        setSendTxRef(result?.data?.txHash ?? null);
        setSendTo("");
        setSendAmount("");
        setSendBusy(false);
        await refreshBalance();
      });
    } catch (e: any) {
      setSendStatus("Error: " + e.message);
      setSendBusy(false);
    }
  }

  return (
    <div className="py-8 max-w-xl">
      <p className="eyebrow mb-3 rise">Claimer portal</p>
      <h1 className="rise font-display font-bold text-ink text-4xl mb-6">File a triage claim</h1>

      {stage === "login" && (
        <div className="card p-8 rise-2 space-y-4">
          <p className="text-mute">Sign in with your email. We'll create a secure wallet for your payout — no crypto app needed.</p>
          <input className="field" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn w-full" onClick={startLogin} disabled={!email}>Continue</button>
          {status && <p className="text-sm text-alert">{status}</p>}
        </div>
      )}

      {(stage === "creating") && (
        <div className="card p-8 rise-2">
          <p className="text-ink font-semibold">{status}</p>
          <p className="text-sm text-mute mt-2">A Circle wallet is being created and secured with your PIN.</p>
        </div>
      )}

      {(stage === "ready" || stage === "filing") && (
        <div className="card p-8 rise-2 space-y-4">
          <div className="flex items-center justify-between text-sm text-mute">
            <span>Wallet ready: <span className="mono text-ink">{wallet?.slice(0, 10)}…{wallet?.slice(-6)}</span></span>
            <button className="text-act hover:underline font-medium" onClick={() => openWallet("ready")}>
              View wallet →
            </button>
          </div>
          <Field label="Policy ID">
            <input className="field mono text-sm" value={policyId} onChange={(e) => setPolicyId(e.target.value)} placeholder="0x… (from your provider)" />
            {modeLoading && <p className="text-xs text-mute mt-1">Checking policy…</p>}
            {!modeLoading && policyId.length >= 10 && mode === "area" && (
              <p className="text-xs text-healthy mt-1">Area policy — no photo needed. Payout follows once the peril is verified for your location.</p>
            )}
          </Field>
          <Field label="Your identifier">
            <input className="field" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="the ID your provider enrolled" />
          </Field>
          <Field label="Peril">
            <select className="field" value={peril} onChange={(e) => setPeril(e.target.value)}>
              <option value="flood">Flood</option>
              <option value="wildfire">Wildfire</option>
              <option value="earthquake">Earthquake</option>
              <option value="weather">Storm / weather</option>
            </select>
          </Field>
          <Field label="Location">
            <div className="flex gap-2">
              <input className="field mono" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="lat" />
              <input className="field mono" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="lng" />
              <button className="btn-ghost text-sm whitespace-nowrap" onClick={useMyLocation}>Use my location</button>
            </div>
          </Field>
          {mode === "verified" && (
            <Field label="Photo of the damage">
              <input type="file" accept="image/*" onChange={onFile} className="text-sm text-mute" />
            </Field>
          )}
          <button className="btn w-full" onClick={fileClaim}
            disabled={stage === "filing" || !policyId || !identifier || !lat || !lng || (mode === "verified" && !imageBase64)}>
            {stage === "filing" ? "Processing…" : "Submit claim"}
          </button>
          {status && <p className="text-sm text-mute">{status}</p>}
        </div>
      )}

      {stage === "result" && outcome && (
        <div className={`card p-8 rise-2 ${outcome.ok ? "border-healthy" : "border-alert"}`}>
          {outcome.ok ? (
            <>
              <h2 className="font-display font-bold text-2xl text-healthy mb-3">Payout sent</h2>
              <p className="mono text-3xl text-ink mb-4">${outcome.payout} USDC</p>
              <div className="text-sm text-mute space-y-1">
                {outcome.mode === "area" ? (
                  <p>Area payout — full cap, no damage scoring required.</p>
                ) : (
                  <>
                    <p>Damage score: {outcome.damage?.score}/100 ({outcome.damage?.severity})</p>
                    <p>Evidence: <span className="mono">{outcome.imageHash?.slice(0, 14)}…</span></p>
                  </>
                )}
                {outcome.matchedEvent ? (
                  <p>
                    Matched event: <span className="mono">{outcome.matchedEvent.source} #{outcome.matchedEvent.eventId}</span>
                    {" "}({new Date(outcome.matchedEvent.eventDate).toLocaleDateString()})
                  </p>
                ) : (
                  <p>Verified by: {outcome.verification?.confirmedBy?.join(", ") || "—"} (live signal, no discrete event id)</p>
                )}
                <p>Payout tx: <span className="mono">{outcome.payoutTx?.slice(0, 14)}…</span></p>
              </div>

              {/* The wallet view has balance + send; these links are quick
                  independent verification that the USDC landed on-chain.
                  Full fiat off-ramp (USDC -> bank) stays a documented roadmap item. */}
              <div className="mt-5 pt-5 border-t border-line/70 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">Your wallet</p>
                  <button className="text-act hover:underline text-sm font-medium" onClick={() => openWallet("result")}>
                    View balance / send →
                  </button>
                </div>
                <p className="mono text-sm text-ink break-all">{wallet}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <a
                    className="text-act hover:underline"
                    href={`https://testnet.arcscan.app/address/${wallet}`}
                    target="_blank" rel="noopener noreferrer"
                  >
                    View wallet on Arcscan →
                  </a>
                  {outcome.payoutTx && (
                    <a
                      className="text-act hover:underline"
                      href={`https://testnet.arcscan.app/tx/${outcome.payoutTx}`}
                      target="_blank" rel="noopener noreferrer"
                    >
                      View payout transaction →
                    </a>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display font-bold text-2xl text-alert mb-2">Claim not approved</h2>
              <p className="text-mute">Stage: {outcome.stage}</p>
              <p className="text-ink mt-1">{outcome.reason}</p>
              {outcome.matchedEvent && (
                <p className="text-sm text-mute mt-3">
                  Nearest matching event: <span className="mono">{outcome.matchedEvent.source} #{outcome.matchedEvent.eventId}</span>
                  {" "}({new Date(outcome.matchedEvent.eventDate).toLocaleDateString()})
                </p>
              )}
            </>
          )}
        </div>
      )}

      {stage === "wallet" && (
        <div className="card p-8 rise-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-2xl text-ink">Your wallet</h2>
            <button className="text-sm text-mute hover:text-act" onClick={() => setStage(returnStageRef.current)}>
              ← Back
            </button>
          </div>

          <div>
            <p className="mono text-xs text-mute break-all mb-3">{wallet}</p>
            <p className="eyebrow mb-1">Balance</p>
            {balanceLoading ? (
              <p className="text-mute text-sm">Loading…</p>
            ) : balanceError ? (
              <p className="text-alert text-sm">{balanceError}</p>
            ) : (
              <p className="mono text-3xl text-ink">${balance ?? "0"} USDC</p>
            )}
            <button className="text-act hover:underline text-sm font-medium mt-2" onClick={refreshBalance} disabled={balanceLoading}>
              Refresh
            </button>
          </div>

          <div className="pt-5 border-t border-line/70 space-y-3">
            <p className="eyebrow">Send USDC</p>
            <Field label="Destination address">
              <input className="field mono text-sm" value={sendTo} onChange={(e) => setSendTo(e.target.value)}
                placeholder="0x…" />
            </Field>
            <Field label="Amount (USDC)">
              <input className="field mono" value={sendAmount} onChange={(e) => setSendAmount(e.target.value)}
                placeholder="0.00" inputMode="decimal" />
            </Field>
            <button className="btn w-full" onClick={sendFunds}
              disabled={sendBusy || !sendTo || !sendAmount}>
              {sendBusy ? "Processing…" : "Send"}
            </button>
            {sendStatus && (
              <p className={`text-sm ${sendStatus.startsWith("Error") || sendStatus.includes("failed") ? "text-alert" : "text-mute"}`}>
                {sendStatus}
              </p>
            )}
            {sendTxRef && (
              <a className="text-act hover:underline text-sm" href={`https://testnet.arcscan.app/tx/${sendTxRef}`}
                target="_blank" rel="noopener noreferrer">
                View transaction on Arcscan →
              </a>
            )}
            <p className="text-xs text-mute">
              On-chain send only — a full fiat off-ramp (USDC → bank) is a roadmap item, not built here.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="eyebrow block mb-2">{label}</label>
      {children}
    </div>
  );
}
