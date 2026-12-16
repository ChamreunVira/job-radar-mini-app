export function formatTimeAgo(isoDate: string | null, now = Date.now()): string {
  if (!isoDate) return "Not yet";
  const minutes = Math.max(0, Math.round((now - new Date(isoDate).getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}
