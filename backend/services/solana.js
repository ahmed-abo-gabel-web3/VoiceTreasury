const { Connection, PublicKey, LAMPORTS_PER_SOL } = require("@solana/web3.js");

const connection = new Connection("https://api.devnet.solana.com");

async function getWalletBalance(walletAddress) {
  try {
    const publicKey = new PublicKey(walletAddress);
    const balance = await connection.getBalance(publicKey);
    return balance / LAMPORTS_PER_SOL;
  } catch (error) {
    throw new Error("Invalid wallet address or network issue");
  }
}

module.exports = { getWalletBalance };