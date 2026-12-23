/** Returns the 10 digits of an Indian mobile number, or null if it isn't one. */
export function parseIndianMobile(text: string): string | null {
  if (/[^\d\s+()\-.]/.test(text)) return null;
  let digits = text.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** Turns a typed WhatsApp number into digits with the country code, or null if invalid. */
export function parseWhatsAppNumber(text: string): string | null {
  const indian = parseIndianMobile(text);
  if (indian) return `91${indian}`;
  if (/[^\d\s+()\-.]/.test(text)) return null;
  const digits = text.replace(/\D/g, "").replace(/^00/, "");
  // An Indian number that failed the check above is a typing mistake.
  if (digits.startsWith("91")) return null;
  return /^[1-9]\d{10,14}$/.test(digits) ? digits : null;
}
