"use client";

// Shown on the old MetaMask/wagmi provider pages (/dashboard, /policy,
// /vault, /enroll, /policies). They still work against the original demo
// vault and its already-enrolled test policies, but new providers should
// use the Circle-native /provider flow instead — this isn't linked from the
// landing page anymore, only reachable by direct URL/bookmark.
import Link from "next/link";

export function LegacyProviderBanner() {
  return (
    <div className="card p-4 mb-6 border-alert/60 bg-alert/5 flex items-center justify-between gap-4 flex-wrap">
      <p className="text-sm text-mute">
        This is the original MetaMask-based provider flow, kept working for the
        demo vault's existing test data. New providers should use the email-based
        flow instead.
      </p>
      <Link href="/provider" className="btn-ghost text-sm !py-2 shrink-0">
        Go to email sign-in →
      </Link>
    </div>
  );
}
