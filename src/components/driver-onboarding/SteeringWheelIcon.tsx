import React from 'react';

export const SteeringWheelIcon: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2.25" />
    <path d="M12 14.25V21" />
    <path d="M9.8 11.2 3.4 9.6" />
    <path d="M14.2 11.2 20.6 9.6" />
  </svg>
);
