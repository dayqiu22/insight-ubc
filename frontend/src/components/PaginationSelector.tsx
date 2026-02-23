interface Props {
	limit: number,
	offset: number,
	refreshing: boolean,
	onLimitChange: (limit: number) => void,
	onOffsetChange: (offset: number) => void,
	onSubmit: (e: React.FormEvent) => void,
}

export default function PaginationSelector({ limit, offset, refreshing, onLimitChange, onOffsetChange, onSubmit }: Props) {
	return (
		<form className="pagination-container" onSubmit={onSubmit}>
			<div className="pagination-params">
				<label htmlFor="limit">Items per page</label>
				<input
					id="limit"
					type="number"
					value={limit}
					onChange={(e) => onLimitChange(Number(e.target.value))}
					required
				/>
			</div>
			<div className="pagination-params">
				<label htmlFor="offset">Start at item #</label>
				<input
					id="offset"
					type="number"
					value={offset}
					onChange={(e) => onOffsetChange(Number(e.target.value))}
					required
				/>
			</div>
			<div className="pagination-btn">
				<button type="submit" className="btn btn-primary" disabled={refreshing}>
					{refreshing ? "Refreshing..." : "Refresh"}
				</button>
			</div>
		</form>
	)
}