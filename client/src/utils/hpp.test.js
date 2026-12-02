import { describe, expect, it } from 'vitest'
import { ingredientCost, netProfit, sellingPrice, totalHpp } from './hpp'

describe('hpp', () => {
  it('menjumlah biaya bahan', () => {
    expect(ingredientCost([{ qty: 500, pricePerBase: 12 }, { qty: '100', pricePerBase: 45 }])).toBe(10500)
  })
  it('menambah operasional dan susut', () => {
    expect(totalHpp({ ingredientsTotal: 10500, gas: 1200, labor: 750, wastePercent: 5 })).toBe(13073)
  })
  it('input tidak valid dianggap 0', () => {
    expect(totalHpp({ ingredientsTotal: 0, gas: 'abc', labor: -5, wastePercent: '' })).toBe(0)
  })
  it('harga jual memperhitungkan margin dan fee', () => {
    expect(sellingPrice(10000, 30)).toBe(14286)
    expect(sellingPrice(10000, 30, 20)).toBe(20000)
  })
  it('margin + fee >= 100% mengembalikan null', () => {
    expect(sellingPrice(10000, 80, 20)).toBeNull()
  })
  it('profit bersih = harga - HPP - fee', () => {
    expect(netProfit(20000, 10000, 20)).toBe(6000)
  })
})