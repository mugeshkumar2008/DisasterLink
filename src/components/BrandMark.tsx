import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 36, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="DisasterLink Emblem"
    >
      <rect width="48" height="48" rx="12" fill="#0E1729" />
      <rect
        x="1"
        y="1"
        width="46"
        height="46"
        rx="11"
        stroke="#FF5A1F"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <path
        d="M24 8L37 13.5V23.5C37 31.8 31.4 38.6 24 41C16.6 38.6 11 31.8 11 23.5V13.5L24 8Z"
        fill="#152238"
        stroke="#FF5A1F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 24.5H19.5L22 19L25.5 29.5L28 24.5H32.5"
        stroke="#FF5A1F"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="14" r="2" fill="#38BDF8" />
    </svg>
  );
};
