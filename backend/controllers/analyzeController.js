const { getWalletBalance } = require("../services/solana");
const { analyzeWithAI } = require("../services/ai");
const { calculateRisk } = require("../utils/risk");
const { generateSpeech } = require("../services/tts");

function cleanAIResponse(text) {
  try {
    let cleaned = text.trim();

    const match = cleaned.match(/{[\s\S]*/);

    if (!match) {
      throw new Error("No JSON found");
    }

    cleaned = match[0];

    if (!cleaned.endsWith("}")) {
      cleaned += "}";
    }

    cleaned = cleaned.replace(/\n/g, " ");

    return JSON.parse(cleaned);

  } catch (err) {
    return null;
  }
}

async function analyze(req, res) {
  try {
    const { question, wallet, dailyExpense, requestedAmount } = req.body;

    if (!wallet || dailyExpense === undefined) {
      return res.status(400).json({
        error: "wallet and dailyExpense are required"
      });
    }

    if (dailyExpense <= 0) {
      return res.status(400).json({
        error: "dailyExpense must be greater than 0"
      });
    }

    // 1. Wallet Balance
    const balance = await getWalletBalance(wallet);

    // 2. Risk Engine
    const {
      runwayDays,
      riskLevel,
      shouldBlock
    } = calculateRisk({
      balance,
      dailyExpense,
      requestedAmount
    });

    // 3. AI Analysis
    const aiRaw = await analyzeWithAI({
      question,
      balance,
      dailyExpense,
      runwayDays,
      riskLevel,
      requestedAmount
    });

    // 4. Parse AI Response
    let aiParsed = cleanAIResponse(aiRaw);

    if (!aiParsed) {
      aiParsed = {
        decision: "unsafe",
        reason: "AI response formatting issue",
        advice: "Delay this transaction until treasury stability improves"
      };
    }

    // 5. Text To Speech
    let audio = null;

    try {
      audio = await generateSpeech(aiParsed.advice);
    } catch (err) {
      console.error("TTS Error:", err.message);
    }

    // 6. Final Response
    res.json({
      balance,
      runwayDays: Math.floor(runwayDays),
      riskLevel,
      shouldBlock,
      ai: aiParsed,
      audio
    });

  } catch (error) {
    console.error("Server Error:", error.message);

    res.status(500).json({
      error: error.message || "Failed to analyze treasury"
    });
  }
}

module.exports = { analyze };