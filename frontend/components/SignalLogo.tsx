export function SignalLogo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path
        fill="#3a76f0"
        d="M32 8c-13.3 0-24 9.9-24 22.1 0 5.2 2 9.9 5.4 13.6L11 54l11.1-4.1c3 .9 6.4 1.4 9.9 1.4 13.3 0 24-9.9 24-22.1S45.3 8 32 8z"
      />
      <path
        fill="none"
        stroke="#d2dffb"
        strokeWidth="3"
        strokeDasharray="7 3"
        d="M32 4C15.7 4 3 15.4 3 30c0 6.5 2.5 12.3 6.8 16.7L7 60l14.4-5.3c3.3 1 6.9 1.5 10.6 1.5 16.3 0 29-11.4 29-26S48.3 4 32 4z"
      />
    </svg>
  );
}
