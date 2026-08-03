// Read the claimer's wallet balance via Circle's user-controlled wallets API.
// Body: { userToken }
import { NextResponse } from "next/server";
import { circleUCW } from "@/lib/circle-server";

export async function POST(req: Request) {
  try {
    const { userToken } = await req.json();
    if (!userToken) return NextResponse.json({ error: "userToken required" }, { status: 400 });

    const walletsRes = await circleUCW.listWallets({ userToken });
    const wallet = walletsRes.data?.wallets?.[0];
    if (!wallet?.id) return NextResponse.json({ error: "No wallet found for this user" }, { status: 404 });

    const balRes = await circleUCW.getWalletTokenBalance({ userToken, walletId: wallet.id });
    const balances = balRes.data?.tokenBalances ?? [];
    // Arc's native gas token IS USDC — balance shows on the isNative entry,
    // not as an ERC-20 line item.
    const usdc = balances.find((b) => b.token?.isNative) ?? balances[0];

    return NextResponse.json({
      address: wallet.address,
      balance: usdc?.amount ?? "0",
      symbol: usdc?.token?.symbol ?? "USDC",
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
