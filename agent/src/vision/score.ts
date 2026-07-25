// Damage scoring via Groq vision (Qwen multimodal). Returns a 0..100 structural
// damage score + rationale. Free tier, OpenAI-compatible endpoint.
// Model note: Groq is retiring Llama-4 Scout; qwen/qwen3.6-27b is the current
// vision model and supports JSON mode.

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const VISION_MODEL = "qwen/qwen3.6-27b";

export interface DamageResult {
  score: number;          // 0..100
  severity: "none" | "minor" | "moderate" | "severe" | "destroyed";
  rationale: string;
  aboveThreshold: boolean; // score >= payout threshold
}

const SYSTEM = `You are a disaster damage assessor for an emergency insurance triage system.
You will see a photo of property claimed to be damaged by a disaster.
Assess the STRUCTURAL damage objectively and respond with json only.
Return a json object with exactly these keys:
{"score": <integer 0-100>, "severity": "none|minor|moderate|severe|destroyed", "rationale": "<one sentence>"}
score guide: 0 = no visible damage, 25 = minor, 50 = moderate, 75 = severe, 100 = destroyed.
Be conservative: if the photo does not clearly show disaster damage, score low.
Output only the json object, no other text.`;

// threshold below which no triage payout fires
const PAYOUT_THRESHOLD = 40;

export async function scoreDamage(
  imageBase64: string,
  mimeType: string,
  perilContext: string,
): Promise<DamageResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("Missing GROQ_API_KEY");

  const dataUrl = `data:${mimeType};base64,${imageBase64}`;

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: VISION_MODEL,
      temperature: 0,
      reasoning_effort: "none",
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: [
           { type: "text", text: `Claimed peril: ${perilContext}. Assess structural damage in this photo. Respond with json only.` },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Groq ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  const raw = data.choices?.[0]?.message?.content ?? "{}";
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // extract the first {...} block from any surrounding text/reasoning
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```json|```/g, "");
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error(`Vision returned no JSON: ${raw.slice(0, 200)}`);
    parsed = JSON.parse(match[0]);
  }

  const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
  return {
    score,
    severity: parsed.severity ?? "none",
    rationale: parsed.rationale ?? "",
    aboveThreshold: score >= PAYOUT_THRESHOLD,
  };
}

export { PAYOUT_THRESHOLD };
