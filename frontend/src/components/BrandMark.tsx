import React from 'react';

interface Props {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

/**
 * Clean Hyundai-inspired geometric oval emblem mark for navigation and authentication headers.
 */
export const BrandMark: React.FC<Props> = ({ size = 'md', inverted = false }) => {
  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 rounded-2xl'
        : 'h-10 w-10 rounded-xl';

  const svgSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-7 w-7' : 'h-5 w-5';

  return (
    <div
      className={`flex shrink-0 items-center justify-center ${dims} ${
        inverted
          ? 'bg-gradient-to-br from-[#00C2F3] via-[#0095CF] to-[#006CB5] text-white shadow-glow'
          : 'bg-gradient-to-br from-[#002F6C] via-[#004E98] to-[#007AC2] text-white shadow-md shadow-[#004E98]/35'
      }`}
    >
      <svg
        viewBox="0 0 40 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={svgSize}
        aria-hidden="true"
      >
        <ellipse cx="20" cy="12" rx="18" ry="10" stroke="currentColor" strokeWidth="2.4" />
        <path
          d="M11.5 19.5C13.5 14 14.5 9.5 15.8 4.5M28.5 4.5C26.5 10 25.5 14.5 24.2 19.5M14.2 12.6C17.8 11.4 22.2 11.4 25.8 12.6"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
