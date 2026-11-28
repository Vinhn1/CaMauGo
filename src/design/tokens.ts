export const CAMAU_DESIGN_TOKENS = {
  colors: {
    brandPrimary: '#007B5F', // Xanh ngọc Cà Mau
    brandPrimaryDark: '#00644D',
    brandPrimarySoft: '#ECFDF7',
    warmAccent: '#F59E0B', // Vàng hổ phách nhấn CTA & cảnh báo
    warmAccentDark: '#D97706',
    neutralLightBg: '#F8FAFC',
    neutralDarkBg: '#0B1220',
    success: '#16A34A',
    warning: '#D97706',
    danger: '#DC2626',
  },
  typography: {
    display: 'Plus Jakarta Sans',
    body: 'DM Sans',
    mono: 'JetBrains Mono',
  },
  radii: {
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
  },
  spacing: {
    touchMinPx: 44,
    driverCtaMinPx: 52,
    containerPadPx: 16,
  },
  shadows: {
    card: '0 1px 2px rgba(15, 23, 42, 0.05)',
    sheet: '0 -8px 30px rgba(15, 23, 42, 0.12)',
  },
} as const;
