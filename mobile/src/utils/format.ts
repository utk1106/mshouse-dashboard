export function fKWD(amount: number, short = false): string {
  if (short) {
    if (amount >= 1_000_000) return `KWD ${(amount / 1_000_000).toFixed(2)}M`;
    if (amount >= 1_000) return `KWD ${(amount / 1_000).toFixed(1)}k`;
  }
  return `KWD ${amount.toFixed(3)}`;
}

export function fNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function fDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  return `${parseInt(d, 10)} ${MONTHS[parseInt(m, 10) - 1]} ${y}`;
}

export function errorMessage(err: unknown): string {
  const e = err as { response?: { status?: number; data?: { detail?: string } }; message?: string };
  if (e?.response?.status === 503) return 'Odoo server unavailable. Try again later.';
  if (e?.response?.status === 502) return 'Error fetching data from Odoo.';
  if (e?.message === 'Network Error') return 'Network error. Check your connection.';
  return e?.response?.data?.detail ?? 'Something went wrong. Try again.';
}
