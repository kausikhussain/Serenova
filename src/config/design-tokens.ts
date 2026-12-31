export const COLORS = {
  panelBg: '#0d0b09',
  cream: '#efe9df',
  gold: '#d8b98a',
  logoNavy: '#0a1c3a',
  logoGold: '#c39a49',
  white: '#ffffff',
  textSecondary: '#afa79c',
  statusAvailable: '#8fb888',
  statusReserved: '#d8b98a',
  statusSold: '#8b8379',
} as const;

export const EASING = {
  panel: 'cubic-bezier(0.16, 1, 0.3, 1)',
  structural: 'cubic-bezier(0.42, 0, 0.18, 1)',
} as const;

export const TIME_RANGE = {
  minMinutes: 15 * 60 + 30, // 3:30 PM = 930
  maxMinutes: 22 * 60, // 10:00 PM = 1320
  defaultMinutes: 19 * 60 + 45, // 7:45 PM = 1185
  presets: [
    { minutes: 15 * 60 + 30, label: '3:30 PM', short: 'Afternoon' },
    { minutes: 17 * 60 + 40, label: '5:40 PM', short: 'Golden hour' },
    { minutes: 19 * 60 + 45, label: '7:45 PM', short: 'Dusk' },
    { minutes: 21 * 60 + 40, label: '9:40 PM', short: 'Night' },
  ],
} as const;

export const STATUS_META = {
  available: {
    label: 'Available',
    upper: 'AVAILABLE',
    color: COLORS.statusAvailable,
  },
  reserved: {
    label: 'Reserved',
    upper: 'RESERVED',
    color: COLORS.statusReserved,
  },
  sold: {
    label: 'Sold',
    upper: 'SOLD',
    color: COLORS.statusSold,
  },
} as const;
