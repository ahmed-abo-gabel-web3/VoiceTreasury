require("dotenv").config();

const required = ["ELEVEN_API_KEY", "GROQ_API_KEY"];

required.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
});

module.exports = {
  ELEVEN_API_KEY: process.env.ELEVEN_API_KEY,
  GROQ_API_KEY: process.env.GROQ_API_KEY
};