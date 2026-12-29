export const formatMoney = (n, market) => `${market === "US" ? "$" : "₹"}${Number(n).toLocaleString(market === "US" ? "en-US" : "en-IN", { maximumFractionDigits: 2 })}`;
