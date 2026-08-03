// Start a USDC send from the claimer's wallet. Circle requires the same
// challenge+PIN flow as wallet creation — this returns a challengeId that the
// client SDK executes (sdk.execute), same pattern as init-wallet.
// Body: { userToken, destinationAddress, amount }
import { NextResponse } from "next/server";
import { circleUCW } from "@/lib/circle-server";

export async function POST(req: Request) {
  try {
    const { userToken, destinationAddress, amount } = await req.json();
    if (!userToken || !destinationAddress || !amount) {
      return NextResponse.json({ error: "userToken, destinationAddress, and amount required" }, { status: 400 });
    }

    const walletsRes = await circleUCW.listWallets({ userToken });
    const wallet = walletsRes.data?.wallets?.[0];
    if (!wallet?.id) return NextResponse.json({ error: "No wallet found for this user" }, { status: 404 });

    // Arc's native gas token IS USDC (see lib/wagmi.ts), so this is a plain
    // native-token transfer — empty tokenAddress, per the SDK's own doc
    // comment ("Empty for native tokens"). ARC-TESTNET isn't in this SDK
    // version's generated TokenBlockchain enum yet — same gap already
    // worked around with `as any` in api/claimer/init-wallet.
    const res = await circleUCW.createTransaction({
      userToken,
      walletId: wallet.id,
      destinationAddress,
      amounts: [String(amount)],
      tokenAddress: "",
      blockchain: "ARC-TESTNET" as any,
      fee: { type: "level", config: { feeLevel: "MEDIUM" } },
    });

    return NextResponse.json({ challengeId: res.data?.challengeId });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
