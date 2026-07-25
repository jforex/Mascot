import { NextResponse } from "next/server";
import { circleUCW } from "@/lib/circle-server";

export async function POST(req: Request) {
  try {
    const { userId } = await req.json();
    if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

    try {
      await circleUCW.createUser({ userId });
    } catch (e: any) {
      console.log("createUser error:", JSON.stringify(e?.response?.data ?? e?.message));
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
    console.log("token/user route error:", JSON.stringify(e?.response?.data ?? e?.message));
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}