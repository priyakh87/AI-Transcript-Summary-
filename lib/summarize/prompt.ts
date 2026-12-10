import type { Mode } from "./types";

export function buildPrompt(text: string, mode?: Mode) {
  const instruction =
    mode === "bullets"
      ? "Summarize the transcript into 4-8 clear bullet points. Include every distinct key point, decision, and action. Return exactly one bullet per line, starting with '- '. Do not add headings, numbering, or prose."
      : mode === "actions"
      ? "Extract every concrete action item from the transcript. Return one action per line, starting with '- [ ] '. Include the task and any stated owner or deadline when available. Do not add headings, explanations, or prose."
      : "Write a concise executive summary of the transcript.";

  return `${instruction}

Rules:
- Be accurate; do not invent details.
- Keep output under ~12 lines unless necessary.
- Use clear formatting.
- If the transcript has section headings or questions, include at least one point for each section.
- Do not ignore major sections; ensure balanced coverage.

Transcript:
${text}`;
}

export function buildCombinePrompt(summaries: string[], mode?: Mode) {
  const instruction =
    mode === "bullets"
      ? "Combine the partial summaries into 4-8 concise bullet points. Include every distinct key point, decision, and action. Return exactly one bullet per line, starting with '- '. Do not add headings, numbering, or prose."
      : mode === "actions"
      ? "Combine the partial summaries into one action checklist. Include every concrete action, owner, and deadline when available. Return one action per line, starting with '- [ ] '. Do not add headings, explanations, or prose."
      : "Combine the partial summaries into a concise executive summary.";

  return `${instruction}

Rules:
- Be accurate; do not invent details.
- Keep output under ~12 lines unless necessary.
- Use clear formatting.
- Preserve coverage across all sections represented in the partial summaries.

Partial summaries:
${summaries.join("\n\n")}`;
}
