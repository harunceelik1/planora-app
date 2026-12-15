/**
 * Yeni sprintin adı: mevcut "Sprint N" adlarının en büyüğünden bir fazlası.
 * (Sayıya göre adlandırmak, bir sprint silinince aynı adı tekrar üretiyordu.)
 */
export function nextSprintName(existingNames: string[]) {
  const numbers = existingNames
    .map((name) => /^Sprint\s+(\d+)$/i.exec(name.trim())?.[1])
    .filter((n): n is string => !!n)
    .map(Number);
  const next = numbers.length ? Math.max(...numbers) + 1 : existingNames.length + 1;
  return `Sprint ${next}`;
}
