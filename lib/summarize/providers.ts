type Provider = "gemini" | "huggingface";

// gemini-2.0-flash was shut down on 1 June 2026. Default to Google's
// recommended replacement and allow overriding it without a code change.
const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  error?: { message?: string };
};

type HuggingFaceItem = { summary_text?: string; generated_text?: string };
type HuggingFaceResponse =
  | HuggingFaceItem[]
  | (HuggingFaceItem & { error?: string; message?: string });

export type ProviderResult = {
  summary: string;
  provider: Provider;
};

export async function summarizeWithGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY.");
  }

  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  // Send the key in a header rather than the URL so it never appears in logs.
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 450 },
    }),
  });

  const raw = await resp.text();
  let json: GeminiResponse | null = null;
  try {
    json = JSON.parse(raw);
  } catch {
    if (!resp.ok) {
      throw new Error(`Gemini API error: ${raw}`);
    }
    throw new Error("Gemini returned non-JSON output.");
  }

  if (!resp.ok) {
    const msg = json?.error?.message || "Gemini API error.";
    throw new Error(msg);
  }

  const summary =
    json?.candidates?.[0]?.content?.parts
      ?.map((p) => p?.text ?? "")
      .join("")
      ?.trim() || "";

  if (!summary) {
    throw new Error("Gemini returned empty output.");
  }

  return summary;
}

export async function summarizeWithHuggingFace(text: string): Promise<string> {
  const apiKey = process.env.HUGGINGFACE_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing HUGGINGFACE_API_KEY. Add it to .env.local and restart the server.",
    );
  }

  const model = process.env.HF_SUMMARY_MODEL || "google/flan-t5-base";
  const url = `https://router.huggingface.co/hf-inference/models/${model}`;

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      inputs: text,
      parameters: { max_new_tokens: 200, temperature: 0.2 },
    }),
  });

  const json = (await resp.json()) as HuggingFaceResponse;

  if (!resp.ok) {
    const msg =
      (!Array.isArray(json) && (json?.error || json?.message)) ||
      "Hugging Face API error.";
    throw new Error(msg);
  }

  const summary = Array.isArray(json)
    ? (json?.[0]?.summary_text || json?.[0]?.generated_text || "").trim()
    : (json?.summary_text || json?.generated_text || "").trim();

  if (!summary) {
    throw new Error("Hugging Face returned empty output.");
  }

  return summary;
}

export async function summarizeWithFallback(
  prompt: string,
  text: string,
): Promise<ProviderResult> {
  try {
    const summary = await summarizeWithGemini(prompt);
    return { summary, provider: "gemini" };
  } catch (err) {
    if (!process.env.HUGGINGFACE_API_KEY) {
      throw err;
    }
    const summary = await summarizeWithHuggingFace(text);
    return { summary, provider: "huggingface" };
  }
}
