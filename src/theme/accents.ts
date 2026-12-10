export const accents = [
  { name: 'Lavender', value: '#a4a3fc' },
  { name: 'Lilac', value: '#c0a8df' },
  { name: 'Mist blue', value: '#9ebadd' },
  { name: 'Sea glass', value: '#9dcac5' },
  { name: 'Sage', value: '#a9c6a7' },
  { name: 'Rose mist', value: '#d9b1bd' },
] as const;

export function knownAccent(value: string | null | undefined) {
  return accents.find(accent => accent.value === value?.toLowerCase())?.value ?? accents[0].value;
}
