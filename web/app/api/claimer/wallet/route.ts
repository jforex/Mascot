// Fetch the claimer's wallet address after creation.
// Body: { userToken }
import { NextResponse } from "next/server";
import { circleUCW } from "@/lib/circle-server";

export async function POST(req: Request) {
  try {
    const { userToken } = await req.json();
    if (!userToken) return NextResponse.json({ error: "userToken required" }, { status: 400 });
    const res = await circleUCW.listWallets({ userToken });
    const wallet = res.data?.wallets?.[0];
    return NextResponse.json({ address: wallet?.address, blockchain: wallet?.blockchain });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
