interface VegBadgeProps {
  isVeg: boolean;
  isEggless?: boolean;
  showLabel?: boolean;
}

export function VegBadge({ isVeg, showLabel = false }: VegBadgeProps) {
  const color = isVeg ? '#1F7A3E' : '#8B2635';
  const label = isVeg ? 'Veg' : 'Non-Veg';

  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={label}
      aria-label={label}
    >
      <span
        className="w-3.5 h-3.5 rounded-[3px] bg-white flex items-center justify-center shrink-0"
        style={{ border: `1.5px solid ${color}` }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: color }}
        />
      </span>
      {showLabel && (
        <span
          className="text-[11px] font-medium tracking-tight"
          style={{ color }}
        >
          {label}
        </span>
      )}
    </span>
  );
}
