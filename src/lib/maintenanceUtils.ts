export function getDaysUntilExpiry(endDate: string): number {
  const end = new Date(endDate);
  const now = new Date();
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function isWarrantyExpiringSoon(endDate: string, thresholdDays = 30): boolean {
  const days = getDaysUntilExpiry(endDate);
  return days <= thresholdDays;
}
