// Expected-delivery text: "Today, 2:00 PM", "Tomorrow", or "Sep 05".
// The time zone is fixed so the server and the browser always print the same text.
const TIME_ZONE = "Asia/Manila";

function dayKey(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: TIME_ZONE }); // YYYY-MM-DD
}

export function formatExpected(
  date: Date | null,
  now: Date = new Date(),
): string {
  if (!date) return "Not set";

  const key = dayKey(date);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  if (key === dayKey(now)) {
    const time = date.toLocaleTimeString("en-US", {
      timeZone: TIME_ZONE,
      hour: "numeric",
      minute: "2-digit",
    });
    return `Today, ${time}`;
  }
  if (key === dayKey(tomorrow)) return "Tomorrow";

  return date.toLocaleDateString("en-US", {
    timeZone: TIME_ZONE,
    month: "short",
    day: "2-digit",
  });
}
