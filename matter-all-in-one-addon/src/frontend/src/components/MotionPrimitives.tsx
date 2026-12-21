import React from "react";
import { motion, type HTMLMotionProps, type Transition } from "motion/react";

/** SwiftUI-calibrated spring presets shared across the entire MAIOC interface. */
export const iosSpring: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.75,
};

export const sheetSpring: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 30,
  mass: 0.85,
};

export const gentleSpring: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 26,
};

interface GlassButtonProps extends HTMLMotionProps<"button"> {
  children: React.ReactNode;
}

/** Tactile Liquid Glass button with iOS press/release spring physics. */
export const GlassButton: React.FC<GlassButtonProps> = ({
  children,
  className = "",
  ...props
}) => (
  <motion.button
    whileHover={props.disabled ? undefined : { scale: 1.015, y: -0.5 }}
    whileTap={props.disabled ? undefined : { scale: 0.955, y: 0.5 }}
    transition={iosSpring}
    className={className}
    {...props}
  >
    {children}
  </motion.button>
);

interface LiquidSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  id?: string;
}

/** Authentic iOS / SwiftUI toggle switch with animated spring thumb. */
export const LiquidSwitch: React.FC<LiquidSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  label,
  id,
}) => (
  <motion.button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    className={`lg-switch ${checked ? "is-on" : ""} ${disabled ? "is-disabled" : ""}`}
    whileTap={disabled ? undefined : { scale: 0.96 }}
    transition={iosSpring}
  >
    <motion.span
      className="lg-switch-thumb"
      layout
      transition={iosSpring}
      animate={{ x: checked ? 20 : 0 }}
    />
  </motion.button>
);

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  badge?: React.ReactNode;
}

interface LiquidSegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel?: string;
  className?: string;
}

/** Sliding glass pill segmented control modeled after SwiftUI Picker(.segmented). */
export function LiquidSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className = "",
}: LiquidSegmentedControlProps<T>) {
  return (
    <div
      className={`lg-segmented ${className}`}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <motion.button
            key={opt.value}
            type="button"
            className={`lg-segmented-item ${active ? "is-active" : ""}`}
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            whileTap={{ scale: 0.96 }}
            transition={iosSpring}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="lg-segmented-pill"
                transition={iosSpring}
              />
            )}
            <span className="lg-segmented-label">{opt.label}</span>
            {opt.badge !== undefined && (
              <span className="lg-segmented-badge">{opt.badge}</span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
