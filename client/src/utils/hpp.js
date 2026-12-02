// Semua nilai uang dalam rupiah. Takaran memakai satuan dasar bahan (gram, ml, butir).
export const toNumber = (v) => {
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : 0
}

// lines: [{ pricePerBase, qty }]
export const ingredientCost = (lines) =>
  lines.reduce((sum, l) => sum + toNumber(l.qty) * toNumber(l.pricePerBase), 0)

// HPP total = (bahan + operasional) dinaikkan sesuai persen susut
export const totalHpp = ({ ingredientsTotal, gas, labor, wastePercent }) => {
  const base = ingredientsTotal + toNumber(gas) + toNumber(labor)
  return Math.round(base * (1 + toNumber(wastePercent) / 100))
}

// Harga jual dengan margin target dan biaya platform (keduanya persen dari harga jual)
// harga = HPP / (1 - margin - fee)
export const sellingPrice = (hpp, marginPercent, feePercent = 0) => {
  const rate = 1 - (toNumber(marginPercent) + toNumber(feePercent)) / 100
  if (rate <= 0) return null // margin + fee >= 100%: tidak mungkin
  return Math.round(hpp / rate)
}

export const netProfit = (price, hpp, feePercent = 0) =>
  Math.round(price - hpp - (price * toNumber(feePercent)) / 100)