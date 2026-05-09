const axios = require("axios");
const { ELEVEN_API_KEY } = require("../config/env");

async function generateSpeech(text) {
  try {
    const response = await axios.post(
      "https://api.elevenlabs.io/v1/text-to-speech/pNInz6obpgDQGcFmaJgB",
      {
        text,
        model_id: "eleven_turbo_v2"
      },
      {
        headers: {
          "xi-api-key": ELEVEN_API_KEY,
          "Content-Type": "application/json"
        },
        responseType: "arraybuffer",
        timeout: 20000
      }
    );

    return Buffer.from(response.data).toString("base64");

  } catch (error) {
    if (error.response) {
      console.error("ElevenLabs status:", error.response.status);
      console.error("ElevenLabs error:", Buffer.from(error.response.data).toString("utf8"));
    } else {
      console.error("ElevenLabs error:", error.message);
    }

    return null;
  }
}

module.exports = { generateSpeech };