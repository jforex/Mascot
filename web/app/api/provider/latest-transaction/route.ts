// The W3SSdk's execute() callback for CREATE_TRANSACTION challenges (which
// contract-execution challenges are) only ever resolves with { type, status }
// — Circle's SDK has no dedicated result type for this challenge kind, unlike
// SIGN_TRANSACTION which carries data.txHash. The actual transaction (and its
// hash) is created asynchronously on Circle's backend, so once the widget
// reports the PIN step completed, the caller has to look the transaction up
// separately. This lists the wallet's most recent transaction — the one the
// challenge just created is always newest, since nothing else writes through
// this wallet concurrently in this flow.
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

    const res = await circleUCW.listTransactions({
      userToken,
      walletIds: [wallet.id],
      order: "DESC",
      pageSize: 1,
    });
    const tx = res.data?.transactions?.[0];
    return NextResponse.json({ id: tx?.id, state: tx?.state, txHash: tx?.txHash });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
