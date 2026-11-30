export const money = (value: number) => `Rs. ${value.toLocaleString('en-LK', { maximumFractionDigits: 2 })}`
