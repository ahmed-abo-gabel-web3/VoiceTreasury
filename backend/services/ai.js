const axios = require("axios");
const { GROQ_API_KEY } = require("../config/env");

async function analyzeWithAI({
  question,
  balance,
  dailyExpense,
  runwayDays,
  riskLevel,
  requestedAmount
}) {
  const prompt = `
You are a financial advisor for a Web3 DAO treasury.

Return ONLY valid JSON in this format:
{
  "decision": "safe" or "unsafe",
  "reason": "short explanation",
  "advice": "practical recommendation"
}

User question:
${question || "No question provided"}

Wallet balance: ${balance} SOL
Daily expense: ${dailyExpense} SOL
Runway days: ${Math.floor(runwayDays)}
Risk level: ${riskLevel}
Requested payment: ${requestedAmount || 0} SOL
`;

  try {
    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "llama-3.1-8b-instant",
        messages: [
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.3
      },
      {
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        timeout: 15000
      }
    );

    const content = response.data.choices[0].message.content;

    if (!content) {
      throw new Error("Empty response from Groq");
    }

    return content;

  } catch (error) {
    throw new Error("AI analysis failed: " + error.message);
  }
}

module.exports = { analyzeWithAI };