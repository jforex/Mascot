"use client";

export function VaultGauge({
  reserveUsdc, deployedPct, floorUsdc,
}: { reserveUsdc: number; deployedPct: number; floorUsdc: number }) {
  const belowFloor = floorUsdc > 0 && reserveUsdc < floorUsdc;
  const ring = belowFloor ? "#E01F1F" : "#6FA80E";
  const r = 76;
  const c = 2 * Math.PI * r;
  const dash = (Math.min(deployedPct, 100) / 100) * c;

  return (
    <div className="card p-8 flex items-center gap-10 rise">
      <svg width="200" height="200" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r={r} fill="none" stroke="#D5DBE3" strokeWidth="16" />
        <circle
          cx="100" cy="100" r={r} fill="none" stroke={ring} strokeWidth="16"
          strokeDasharray={`${dash} ${c - dash}`} strokeLinecap="round"
          transform="rotate(-90 100 100)"
          style={{ ["--len" as any]: c, animation: "sweep 1.1s cubic-bezier(.2,.7,.2,1) both" }}
        />
        <circle cx="100" cy="100" r="30" fill={ring} opacity="0.14"
          style={{ animation: "pulse-ring 2.4s ease-in-out infinite" }} />
        <text x="100" y="94" textAnchor="middle" className="mono" fill="#10151C" fontSize="30" fontWeight="700">
          {deployedPct.toFixed(0)}%
        </text>
        <text x="100" y="116" textAnchor="middle" fill="#3A4453" fontSize="11" letterSpacing="2">
          IN YIELD
        </text>
      </svg>
      <div className="space-y-4">
        <div>
          <div className="eyebrow">Reserve</div>
          <div className="mono text-3xl font-bold text-ink">${reserveUsdc.toLocaleString()}</div>
        </div>
        <div>
          <div className="eyebrow">Liquidity floor</div>
          <div className="mono text-base text-mute">${floorUsdc.toLocaleString()}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: ring }} />
          <span className="text-sm font-semibold" style={{ color: ring }}>
            {belowFloor ? "Below floor — redeem needed" : "Solvent & earning"}
          </span>
        </div>
      </div>
    </div>
  );
}
