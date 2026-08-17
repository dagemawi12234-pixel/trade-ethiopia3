function extractOutputText(data) {
  if (typeof data?.output_text === "string") return data.output_text;

  const chunks = [];
  for (const item of data?.output || []) {
    for (const content of item?.content || []) {
      if (typeof content?.text === "string") chunks.push(content.text);
    }
  }
  return chunks.join("\n").trim();
}

function parseJson(text) {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(cleaned);
}

export async function generateTask(req, res) {
  const prompt = String(req.body?.prompt || "").trim();

  if (!prompt) {
    return res.status(400).json({ message: "Please describe what you want to accomplish." });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({
      message: "AI is not configured yet. Add OPENAI_API_KEY to backend/.env and restart the backend."
    });
  }

  const model = process.env.OPENAI_MODEL || "gpt-5.6";

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text:
                  "You are TaskFlow AI, a task planning assistant. " +
                  "Turn the user's goal into one practical task. " +
                  "Return ONLY valid JSON with exactly these keys: " +
                  "title (string), description (string), priority (Low|Medium|High), " +
                  "estimatedHours (number), subtasks (array of 3-6 strings)."
              }
            ]
          },
          {
            role: "user",
            content: [{ type: "input_text", text: prompt }]
          }
        ]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI API error:", data);
      return res.status(response.status >= 400 && response.status < 500 ? 400 : 502).json({
        message: data?.error?.message || "AI request failed."
      });
    }

    const outputText = extractOutputText(data);
    const result = parseJson(outputText);

    const priority = ["Low", "Medium", "High"].includes(result.priority)
      ? result.priority
      : "Medium";

    const estimatedHours = Number.isFinite(Number(result.estimatedHours))
      ? Number(result.estimatedHours)
      : 1;

    const subtasks = Array.isArray(result.subtasks)
      ? result.subtasks.filter(Boolean).slice(0, 6).map(String)
      : [];

    res.json({
      title: String(result.title || prompt).slice(0, 120),
      description: String(result.description || "").slice(0, 1000),
      priority,
      estimatedHours,
      subtasks
    });
  } catch (error) {
    console.error("AI generation error:", error);
    res.status(502).json({
      message: "Could not generate an AI task. Check your API key/model and try again."
    });
  }
}
