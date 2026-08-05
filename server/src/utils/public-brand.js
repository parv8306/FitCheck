/**
 * Strip third-party supplier branding from API responses.
 */
export function publicBrandName(name) {
  if (!name) return name;
  if (/bonkers\s*corner/i.test(name) || /^bonkers$/i.test(name.trim())) return "FitCheck";
  return name;
}
