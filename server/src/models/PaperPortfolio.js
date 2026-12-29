import mongoose from "mongoose";

const holdingSchema = new mongoose.Schema({
  symbol: { type: String, required: true, maxlength: 24 },
  name: { type: String, required: true, maxlength: 120 },
  exchange: { type: String, required: true, maxlength: 40 },
  source: { type: String, enum: ["demo", "twelve-data"], required: true },
  quantity: { type: Number, required: true, min: 1, max: 1000000 },
  average: { type: Number, required: true, min: 0 },
  last: { type: Number, required: true, min: 0 },
}, { _id: false, strict: "throw" });

const orderSchema = new mongoose.Schema({
  id: { type: String, required: true, maxlength: 64 },
  idempotencyKey: { type: String, required: true, maxlength: 128 },
  symbol: { type: String, required: true, maxlength: 24 },
  name: { type: String, required: true, maxlength: 120 },
  exchange: { type: String, required: true, maxlength: 40 },
  source: { type: String, enum: ["demo", "twelve-data"], required: true },
  side: { type: String, enum: ["buy", "sell"], required: true },
  quantity: { type: Number, required: true, min: 1, max: 100000 },
  price: { type: Number, required: true, min: 0 },
  time: { type: Date, required: true },
}, { _id: false, strict: "throw" });

const portfolioSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "KitefolioUser", required: true, index: true },
  market: { type: String, enum: ["IN", "US"], required: true },
  cash: { type: Number, required: true, min: 0, default: 100000 },
  holdings: { type: [holdingSchema], default: [], validate: { validator: (items) => items.length <= 200, message: "Portfolio supports up to 200 holdings." } },
  orders: { type: [orderSchema], default: [] },
}, { timestamps: true, optimisticConcurrency: true, strict: "throw" });
portfolioSchema.index({ userId: 1, market: 1 }, { unique: true });

export const PaperPortfolio = mongoose.models.KitefolioPaperPortfolio || mongoose.model("KitefolioPaperPortfolio", portfolioSchema);
