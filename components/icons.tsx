import type { ReactNode } from 'react';

function Icon({ size = 24, className = '', children }: { size?: number; className?: string; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}

type IconProps = { size?: number; className?: string };

export const DieIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path strokeWidth={2.6} d="M8.2 8.2h.01M15.8 8.2h.01M12 12h.01M8.2 15.8h.01M15.8 15.8h.01" />
  </Icon>
);
export const PlusIcon = (p: IconProps) => <Icon {...p}><path d="M12 5v14M5 12h14" /></Icon>;
export const CometIcon = (p: IconProps) => (
  <Icon {...p}><circle cx="8.5" cy="15.5" r="5" /><path d="M9 7.5L16 3M13 11.5L21 5M15.5 15L21 11" /></Icon>
);
export const ShieldIcon = (p: IconProps) => (
  <Icon {...p}><path d="M12 3l7.5 3v5.5c0 4.7-3.1 7.9-7.5 9.5-4.4-1.6-7.500-4.800-7.500-9.500V6z" /></Icon>
);
export const WheelIcon = (p: IconProps) => (
  <Icon {...p}><circle cx="12" cy="12" r="9" /><path d="M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9" /></Icon>
);
export const MaskIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 9.500c3-1.500 6-1.500 9 0 3-1.500 6-1.500 9 0 0 5-2 7-4.500 7-2 0-3-1.800-4.500-1.800S9.500 16.500 7.500 16.500C5 16.500 3 14.500 3 9.500z" />
    <path d="M7 12h2.500M14.500 12H17" />
  </Icon>
);
export const UpIcon = (p: IconProps) => <Icon {...p}><path d="M6 12l6-6 6 6M6 18.500l6-6 6 6" /></Icon>;
export const BeerIcon = (p: IconProps) => (
  <Icon {...p}><path d="M5 9h11v11H5zM16 11h3v6h-3M5 9c-2-3 1-5 3-4 1-2 4-2 5 0 3-1 4 2 3 4" /></Icon>
);
export const WineIcon = (p: IconProps) => (
  <Icon {...p}><path d="M7 3h10c1 6-1 10-5 10S6 9 7 3zM12 13v8M8 21h8M7 7h10" /></Icon>
);
export const ShotIcon = (p: IconProps) => <Icon {...p}><path d="M5 5h14l-2 15H7zM6 11h12" /></Icon>;
export const WaterIcon = (p: IconProps) => (
  <Icon {...p}><path d="M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z" /></Icon>
);
export const CardsIcon = (p: IconProps) => (
  <Icon {...p}><rect x="8.500" y="3.500" width="11" height="15" rx="2.200" /><path d="M5.500 7v11.300a2.200 2.200 0 002.200 2.200H15" /></Icon>
);
export const ChevronRight = (p: IconProps) => <Icon {...p}><path d="M9 5l7 7-7 7" /></Icon>;
export const ChevronLeft = (p: IconProps) => <Icon {...p}><path d="M15 5l-7 7 7 7" /></Icon>;
export const ChevronDown = (p: IconProps) => <Icon {...p}><path d="M5 9l7 7 7-7" /></Icon>;
