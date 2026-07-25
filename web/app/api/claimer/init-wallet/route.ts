// PIN flow — step 2: initialize PIN + wallet on Arc testnet.
// Returns a challengeId the client SDK executes (user sets their PIN).
// Body: { userToken }
import { NextResponse } from "next/server";
import { circleUCW } from "@/lib/circle-server";

export async function POST(req: Request) {
  try {
    const { userToken } = await req.json();
    if (!userToken) return NextResponse.json({ error: "userToken required" }, { status: 400 });

    const res = await circleUCW.createUserPinWithWallets({
      userToken,
      blockchains: ["ARC-TESTNET"] as any,
      accountType: "EOA",
    });
    return NextResponse.json({ challengeId: res.data?.challengeId });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
