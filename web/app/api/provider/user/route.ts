// Same pattern as api/claimer/user, for providers. userId is namespaced
// ("provider:<email>") so a person using the same email as both a provider
// and a claimer gets two distinct Circle users/wallets, not one shared
// wallet accidentally used for both roles — Circle's userId is a flat
// string namespace with no built-in role concept.
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { circleUCW } from "@/lib/circle-server";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    if (!email) return NextResponse.json({ error: "email required" }, { status: 400 });
    const hash = createHash("sha256").update(`provider:${email}`).digest("hex");
    const userId = `${hash.slice(0,8)}-${hash.slice(8,12)}-${hash.slice(12,16)}-${hash.slice(16,20)}-${hash.slice(20,32)}`; 

    try {
      await circleUCW.createUser({ userId });
    } catch (e: any) {
      console.log("provider createUser error:", JSON.stringify(e?.response?.data ?? e?.message));
      const msg = String(e?.message ?? "");
      const is409 = msg.includes("409") || msg.toLowerCase().includes("exist") || msg.includes("155106");
      if (!is409) throw e;
    }

    const tokenRes = await circleUCW.createUserToken({ userId });
    return NextResponse.json({
      userToken: tokenRes.data?.userToken,
      encryptionKey: tokenRes.data?.encryptionKey,
    });
  } catch (e: any) {
    console.log("provider token/user route error:", JSON.stringify(e?.response?.data ?? e?.message));
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
