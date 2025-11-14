// Payment methods and transaction utilities only
// Fee structure system has been removed - fees are now managed directly in student accounts

// Get payment methods
export const paymentMethods = [
  { value: 'cash', label: 'Cash' },
  { value: 'check', label: 'Check' },
  { value: 'online', label: 'Online Banking' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'gcash', label: 'GCash' },
  { value: 'paymaya', label: 'PayMaya' },
] as const;

// Generate transaction/receipt number
export const generateTransactionNumber = (): string => {
  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 999999).toString().padStart(6, '0');
  return `OR-${year}-${random}`;
};
