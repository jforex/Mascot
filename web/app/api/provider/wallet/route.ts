// Fetch the provider's wallet address + Circle wallet id after creation.
// walletId is needed (not just the address) for contract-execution calls.
// Body: { userToken }
import { NextResponse } from "next/server";
import { circleUCW } from "@/lib/circle-server";

export async function POST(req: Request) {
  try {
    const { userToken } = await req.json();
    if (!userToken) return NextResponse.json({ error: "userToken required" }, { status: 400 });
    const res = await circleUCW.listWallets({ userToken });
    const wallet = res.data?.wallets?.[0];
    return NextResponse.json({ address: wallet?.address, walletId: wallet?.id, blockchain: wallet?.blockchain });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
