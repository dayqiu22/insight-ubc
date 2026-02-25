interface Props {
	limitValue: string;
	startValue: string;
	refreshing: boolean;
	onLimitChange: (value: string) => void;
	onStartChange: (value: string) => void;
	onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
	limitInputId?: string;
	startInputId?: string;
}

export default function PaginationSelector({
	limitValue,
	startValue,
	refreshing,
	onLimitChange,
	onStartChange,
	onSubmit,
	limitInputId = "pagination-limit",
	startInputId = "pagination-start",
}: Props) {
	return (
		<form className="pagination-container" onSubmit={onSubmit}>
			<div className="pagination-params">
				<label htmlFor={limitInputId}>Items per page (1-5000)</label>
				<input
					id={limitInputId}
					type="number"
					min={1}
					max={5000}
					step={1}
					value={limitValue}
					onChange={(event) => onLimitChange(event.target.value)}
					disabled={refreshing}
					required
				/>
			</div>
			<div className="pagination-params">
				<label htmlFor={startInputId}>Start item (1-based)</label>
				<input
					id={startInputId}
					type="number"
					min={1}
					step={1}
					value={startValue}
					onChange={(event) => onStartChange(event.target.value)}
					disabled={refreshing}
					required
				/>
			</div>
			<div className="pagination-btn">
				<button type="submit" className="btn btn-primary" disabled={refreshing}>
					{refreshing ? "Refreshing..." : "Refresh"}
				</button>
			</div>
		</form>
	);
}
