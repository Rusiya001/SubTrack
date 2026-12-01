export const dateKey = (date: Date) => `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
export const parseDate = (value: string) => new Date(`${value}T12:00:00`)
export const today = () => parseDate(dateKey(new Date()))
export function offsetDate(offset: number) {
  const date = today()
  date.setDate(date.getDate() + offset)
  return dateKey(date)
}
export const daysBetween = (date: string) => Math.round((parseDate(date).getTime() - today().getTime()) / 86_400_000)
export const shortDate = (value: string) => parseDate(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const longDate = (value: string) => parseDate(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
