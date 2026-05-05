import type { HTMLAttributes } from "react";
import { useState } from "react";

type NeuFitHubIconProps = HTMLAttributes<HTMLSpanElement> & {
  size?: number;
};

/**
 * Logo icon (SVG) - nhúng inline để không phụ thuộc file ảnh / public.
 */
export function NeuFitHubIcon({ size = 40, className, ...rest }: NeuFitHubIconProps) {
  const [imgFailed, setImgFailed] = useState(false);

  // Prefer user's uploaded logo if `public/logo.png` exists.
  if (!imgFailed) {
    return (
      <span
        {...rest}
        className={className}
        style={{
          display: "inline-flex",
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
          ...(rest.style ?? {}),
        }}
      >
        <img
          src="/logo.png"
          alt="NEU FitHub"
          width={size}
          height={size}
          style={{ display: "block", objectFit: "contain" }}
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      {...rest}
      className={className}
      style={{
        display: "inline-flex",
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        ...(rest.style ?? {}),
      }}
    >
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="neuFill" x1="14" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6D28D9" />
            <stop offset="1" stopColor="#4F46E5" />
          </linearGradient>
          <linearGradient id="neuStroke" x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6D28D9" />
            <stop offset="1" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        {/* Shield */}
        <path
          d="M32 6
             C41 6, 48 11, 54 15
             L54 31
             C54 44, 46 52, 32 58
             C18 52, 10 44, 10 31
             L10 15
             C16 11, 23 6, 32 6Z"
          fill="url(#neuFill)"
          opacity="0.12"
        />
        <path
          d="M32 6
             C41 6, 48 11, 54 15
             L54 31
             C54 44, 46 52, 32 58
             C18 52, 10 44, 10 31
             L10 15
             C16 11, 23 6, 32 6Z"
          stroke="url(#neuStroke)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Monogram: stylized N + dumbbell */}
        <path
          d="M22 44V22
             L39 41V22H43V44H39L22 25V44H22Z"
          fill="#4F46E5"
          opacity="0.92"
        />
        <path
          d="M40 18H46C49 18, 51 20, 51 23V23C51 26, 49 28, 46 28H40V25H45C46 25, 47 24, 47 23V23C47 22, 46 21, 45 21H40V18Z"
          fill="#6D28D9"
        />
        {/* Emerald accent stripe */}
        <path
          d="M18 35
             C24 31, 33 31, 46 36"
          stroke="#10B981"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

type NeuFitHubWordmarkProps = HTMLAttributes<HTMLSpanElement> & {
  subtitle?: string;
  iconSize?: number;
};

export function NeuFitHubWordmark({
  subtitle = "Gym management & bookings",
  iconSize = 40,
  className,
  ...rest
}: NeuFitHubWordmarkProps) {
  return (
    <span {...rest} className={className} style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
      <NeuFitHubIcon size={iconSize} />
      <span className="min-w-0">
        <span className="block truncate text-base font-semibold tracking-tight text-white">NEU FitHub</span>
        <span className="block truncate text-xs text-slate-400">{subtitle}</span>
      </span>
    </span>
  );
}

