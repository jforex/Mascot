// Generic contract-execution challenge for the provider's own Circle (UCW)
// wallet. Unlike claimers — who only ever send plain USDC transfers — a
// provider needs to call several different contract functions (USDC
// approve, vault deposit/withdraw/setRules, PolicyRegistry createPolicy/
// enrollBatch/setActive). Rather than one route per function, this takes the
// ABI signature + params directly, same shape the agent's own DCW path uses
// in agent/src/chain/circle.ts's execContract — just routed through Circle's
// UCW challenge+PIN flow instead of a DCW's silent signing, since the caller
// here must be the provider's own wallet (msg.sender needs to be the
// provider for PolicyRegistry's onlyInsurer-equivalent checks and for the
// vault's onlyInsurer modifier).
// Body: { userToken, contractAddress, abiFunctionSignature, abiParameters }
import { NextResponse } from "next/server";
import { circleUCW } from "@/lib/circle-server";

export async function POST(req: Request) {
  try {
    const { userToken, contractAddress, abiFunctionSignature, abiParameters } = await req.json();
    if (!userToken || !contractAddress || !abiFunctionSignature || !Array.isArray(abiParameters)) {
      return NextResponse.json(
        { error: "userToken, contractAddress, abiFunctionSignature, and abiParameters[] are required" },
        { status: 400 },
      );
    }

    const walletsRes = await circleUCW.listWallets({ userToken });
    const wallet = walletsRes.data?.wallets?.[0];
    if (!wallet?.id) return NextResponse.json({ error: "No wallet found for this user" }, { status: 404 });

    const res = await circleUCW.createUserTransactionContractExecutionChallenge({
      userToken,
      walletId: wallet.id,
      contractAddress,
      abiFunctionSignature,
      abiParameters,
      fee: { type: "level", config: { feeLevel: "MEDIUM" } },
    });

    return NextResponse.json({ challengeId: res.data?.challengeId });
  } catch (e: any) {
    console.log("provider contract-execute error:", JSON.stringify(e?.response?.data ?? e?.message));
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
