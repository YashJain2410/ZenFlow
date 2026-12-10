export function formatTime(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutePart = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secondPart = String(seconds % 60).padStart(2, '0');
  return `${minutePart}:${secondPart}`;
}
