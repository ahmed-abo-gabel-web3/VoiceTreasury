function calculateRisk({ balance, dailyExpense, requestedAmount }) {
  const runwayDays = balance / dailyExpense;

  let riskLevel = "low";
  let shouldBlock = false;

  if (runwayDays < 14 || (requestedAmount && requestedAmount > balance)) {
    riskLevel = "high";
    shouldBlock = true;
  } else if (runwayDays < 30) {
    riskLevel = "medium";
    shouldBlock = false;
  }

  return {
    runwayDays,
    riskLevel,
    shouldBlock
  };
}

module.exports = { calculateRisk };