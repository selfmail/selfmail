const patterns = {
	list: ["1111", "0000", "1111", "0000"],
	agents: ["1111", "1001", "1111", "0110"],
} as const;

interface DotIconProps {
	pattern: keyof typeof patterns;
}

const dots = Array.from({ length: 16 }, (_, index) => ({
	column: index % 4,
	row: Math.floor(index / 4),
})).filter(
	({ column, row }) =>
		!((row === 0 || row === 3) && (column === 0 || column === 3)),
);

export function DotIcon({ pattern }: DotIconProps) {
	return (
		<svg
			aria-hidden="true"
			className="size-4 shrink-0"
			fill="currentColor"
			focusable="false"
			viewBox="0 0 16 16"
		>
			{dots.map(({ column, row }) => (
				<circle
					cx={2 + column * 4}
					cy={2 + row * 4}
					key={`${row}-${column}`}
					opacity={patterns[pattern][row][column] === "1" ? 1 : 0.15}
					r={1.25}
				/>
			))}
		</svg>
	);
}
