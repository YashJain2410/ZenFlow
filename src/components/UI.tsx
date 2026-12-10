import React from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { cn } from '../lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const Card = ({ children, className, onClick, ...props }: CardProps) => (
  <motion.div
    whileHover={onClick ? { scale: 1.02 } : {}}
    whileTap={onClick ? { scale: 0.98 } : {}}
    onClick={onClick}
    className={cn(
      "bg-card p-6 rounded-[14px] border border-border",
      onClick && "cursor-pointer",
      className
    )}
    {...(props as any)}
  >
    {children}
  </motion.div>
);

interface ButtonProps extends HTMLMotionProps<'button'> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = ({ 
  children, 
  className, 
  variant = 'primary', 
  size = 'md',
  type = 'button',
  ...props 
}: ButtonProps) => {
  const variants = {
    primary: "bg-on-surface text-white hover:bg-on-surface/85",
    secondary: "bg-surface-variant text-on-surface hover:bg-border",
    danger: "bg-error text-white hover:bg-error/90",
    ghost: "bg-transparent text-on-surface hover:bg-surface-variant",
    outline: "bg-transparent border border-border text-on-surface hover:bg-surface-variant",
  };

  const sizes = {
    sm: "px-4 py-2 text-sm",
    md: "px-6 py-3 text-base",
    lg: "px-8 py-4 text-lg font-bold",
  };

  return (
    <motion.button
      type={type}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        "rounded-[10px] transition-colors flex items-center justify-center gap-2",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </motion.button>
  );
};

export const ProgressRing = ({ value, size = 160, stroke = 12, label = "OUT OF 100" }: { value: number, size?: number, stroke?: number, label?: string }) => {
  const radius = (size - stroke) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          className="text-surface-variant"
          strokeWidth={stroke}
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className="text-primary transition-all duration-1000 ease-out"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold text-on-surface">{value}</span>
        {label && <span className="text-[10px] font-bold text-primary uppercase tracking-widest">{label}</span>}
      </div>
    </div>
  );
};
