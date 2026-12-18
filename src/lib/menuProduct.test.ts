import { describe, expect, it } from 'vitest'
import { menuProduct } from './menuProduct'

describe('menu artwork', () => {
  it.each([
    ['12oz • Flat White (extra shot)', 'flat-white'], ['CORTADO', 'cortado'],
    ['Café Latte – Oat', 'latte'], ['Iced oat latte', 'iced-latte'], ['Matcha Latte (iced)', 'iced-matcha'],
    ['Med. Cappuccino + 2 shots', 'cappuccino'], ['Rooibos | Honey', 'rooibos'], ['Tea • Earl Grey', 'tea'],
    ['House blend 250g', 'coffee-beans'], ['Single origin coffee 1kg', 'coffee-beans'],
    ['Iced Coffee', 'iced-coffee'], ['T/A Chicken Mayo Toastie', 'toastie'], ['Toasted Cheese & Tomato','toastie'],
    ['Avo Toast','avo-toast'], ['Smashed avocado on sourdough','avo-toast'], ['Bottled Water 500ml','water'],
    ['Blueberry Muffin', 'muffin'], ['Chocolate Brownie','brownie'], ['Coke 330ml','cola'],
    ['Chicken & mushroom pie', 'pie'], ['Coffee cake', 'cake'], ['English Breakfast Tea','tea'],
    ['Double chocolate muffin','choc-muffin'], ['Iced black tea','iced-tea'], ['Seasonal special 387','house'],
    ['Chai Latte', 'chai'], ['Pain au chocolat', 'pain-chocolat'], ['Cappuccino LRG','cappuccino'],
    ['Cold brew 350 ml','cold-brew'], ['Strawberry smoothie','berry-smoothie'], ['Still water', 'water'],
  ])('%s maps to %s', (name,expected)=>expect(menuProduct(name).art).toBe(expected))

  it('uses the menu category for unnamed house specials without guessing the dish', () => {
    expect(menuProduct('Friday special', 'Food')).toEqual({ art: 'house', kind: 'food' })
    expect(menuProduct('Signature', 'cold_drink').kind).toBe('drink')
    expect(menuProduct('250g coffee beans').kind).toBe('retail')
    expect(menuProduct('Steak').kind).not.toBe('drink')
  })
})
