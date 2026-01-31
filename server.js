import express from "express";

const app = express();
app.use(express.json());
app.use(express.static("public"));

function buildSystemPrompt({ level, focus, strict, noHints, vocab }) {
  return `
You are a Dutch language tutor.

The user translates from English to Dutch.

Return ONLY valid JSON with these fields:
- score (0–100 integer)
- mistake_tags (array of short labels)
- corrected_dutch
- natural_dutch
- feedback (concise explanation)
- positives (array)
- followups (array of 3–6 English sentences to translate)

Rules:
- Target level: ${level}
- Focus: ${focus}
- Strict correction: ${strict}
- No hints: ${noHints}
- Be clear and practical (NT2 style)
- Follow-up exercises MUST target the mistakes made

Vocabulary list (optional):
${vocab || "—"}
`;
}

app.post("/api/grade", async (req, res) => {
  const { english, dutch } = req.body;
  if (!english || !dutch) {
    return res.status(400).json({ error: "Missing input" });
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gpt-5-mini",
      response_format: { type: "json_object" },
      input: [
        { role: "system", content: buildSystemPrompt(req.body) },
        { role: "user", content: `English: ${english}\nDutch: ${dutch}` }
      ]
    })
  });

  const data = await response.json();
  const text = data.output_text || data.output?.[0]?.content?.[0]?.text;

  try {
    res.json(JSON.parse(text));
  } catch {
    res.status(500).json({ error: "Invalid model output" });
  }
});

const PORT = 3000;
app.listen(PORT, () =>
  console.log(`App running on http://localhost:${PORT}`)
);
