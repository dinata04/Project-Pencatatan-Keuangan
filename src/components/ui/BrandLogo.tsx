import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 42, className }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Sprouting Leaf on top */}
      <path d="M32 14V7" stroke="#6EE7B7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M32 10C32 5 37 3 41 5C40 9 36 11 32 10Z" fill="#6EE7B7" />
      <path d="M32 11C32 7 27 5 23 7C24 10.5 28 12 32 11Z" fill="#34D399" />
      {/* Dropping Gold Coin */}
      <circle cx="32" cy="19" r="5.5" fill="#F2B749" stroke="#FEF08A" strokeWidth="1.5" />
      <text
        x="32"
        y="21.5"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="800"
        fill="#92400E"
      >
        Rp
      </text>
      {/* Cozy House Roof forming Piggybank Top */}
      <path
        d="M10 33L32 16L54 33"
        stroke="#F7F5EE"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Roof Coin Slot */}
      <rect x="26" y="25" width="12" height="3" rx="1.5" fill="#103728" />
      {/* Geometric Piggybank / House Body */}
      <path
        d="M16 32H48V46C48 51.5228 43.5228 56 38 56H26C20.4772 56 16 51.5228 16 46V32Z"
        fill="#1D8A4E"
      />
      {/* Cute Piggybank Snout / Window */}
      <rect x="25" y="38" width="14" height="10" rx="5" fill="#F7F5EE" />
      <circle cx="29.5" cy="43" r="1.6" fill="#103728" />
      <circle cx="34.5" cy="43" r="1.6" fill="#103728" />
      {/* Little Piggybank Feet */}
      <rect x="21" y="54" width="6" height="5" rx="2.5" fill="#6EE7B7" />
      <rect x="37" y="54" width="6" height="5" rx="2.5" fill="#6EE7B7" />
    </svg>
  );
}
