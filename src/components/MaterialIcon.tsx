import React from 'react';

interface MaterialIconProps {
  name: string;
  className?: string;
  size?: number;
}

export const MaterialIcon: React.FC<MaterialIconProps> = ({ name, className = '', size = 18 }) => (
  <span
    className={`material-symbols-outlined inline-flex items-center justify-center shrink-0 ${className}`}
    style={{ fontSize: size }}
    aria-hidden="true"
  >
    {name}
  </span>
);
