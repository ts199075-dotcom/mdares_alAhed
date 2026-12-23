import React from 'react';

export function ChurchLogo({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="شعار إدارة خدمة الكنيسة"
    >
      <path d="M32 6V16M27.5 10.5H36.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M19 29L32 18L45 29"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22 27V54H42V27"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M28 54V43C28 40.7909 29.7909 39 32 39C34.2091 39 36 40.7909 36 43V54"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M12 54V36L19 31M52 54V36L45 31M8 54H56"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="29" r="2.2" fill="currentColor" />
    </svg>
  );
}
