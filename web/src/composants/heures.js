// "09:00" → "9 h", "13:30" → "13 h 30"
export function heureCourte(t) {
  const [h, m] = t.split(':')
  return m === '00' ? `${Number(h)} h` : `${Number(h)} h ${m}`
}
