export const BRAND = {
  name: 'Drivo',
  tagline: 'Your Journey, Your Ride.',
  colors: {
    navy: '#101D35',
    footerNavy: '#0A1224',
    teal: '#00C2B8',
    tealDark: '#007A74',
    cloud: '#F8FAFC',
    slate: '#64748B',
    border: '#E2E8F0',
  },
} as const;

export function splitBrandTagline(tagline: string): [string, string] {
  const commaIdx = tagline.indexOf(',');
  if (commaIdx === -1) {
    return [tagline, ''];
  }
  return [tagline.slice(0, commaIdx + 1).trim(), tagline.slice(commaIdx + 1).trim()];
}
