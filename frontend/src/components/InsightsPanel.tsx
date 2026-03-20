import { useEffect, useMemo, useState } from "react";
import { executeSearchV2, type SearchPayloadV2, type SearchResultRecord } from "../api/uniflow";
import type { CourseInsightRecord, FacilitiesInsightRecord } from "../types";
import {
	buildCoursePerformanceTrend,
	buildCourseRiskHotspots,
	buildFacilitiesCapacityMix,
	getCourseCodesForDepartment,
	getUniqueDepartments,
	getUniqueRoomTypes,
	getUniqueYears,
	INSIGHT_COLORS,
	type CapacityBuilding,
	type RiskHotspot,
	type TrendPoint,
} from "../utils/insights";

const ALL_OPTION = "ALL";
const TOP_COUNT_OPTIONS = [5, 8, 10, 12];

const COURSE_INSIGHTS_QUERY: SearchPayloadV2 = {
	kind: "course_offerings",
	query: {
		WHERE: {},
		OPTIONS: {
			COLUMNS: ["dept", "code", "year", "avg", "pass", "fail"],
		},
	},
};

const FACILITIES_INSIGHTS_QUERY: SearchPayloadV2 = {
	kind: "facilities",
	query: {
		WHERE: {},
		OPTIONS: {
			COLUMNS: ["name", "building", "type", "seats"],
		},
	},
};

interface TrendChartProps {
	points: TrendPoint[];
	activePoint: TrendPoint | null;
	onHover: (point: TrendPoint | null) => void;
}

interface RiskChartProps {
	items: RiskHotspot[];
	activeItem: RiskHotspot | null;
	onHover: (item: RiskHotspot | null) => void;
}

interface CapacityChartProps {
	items: CapacityBuilding[];
	visibleTypes: string[];
	colorByType: Record<string, string>;
	activeSegment: CapacityHoverState | null;
	onHover: (segment: CapacityHoverState | null) => void;
}

interface CapacityHoverState {
	building: string;
	name: string;
	type: string;
	seats: number;
	totalSeats: number;
	rooms: number;
}

function normalizeCourseInsightRecords(records: SearchResultRecord[]): CourseInsightRecord[] {
	return records.reduce<CourseInsightRecord[]>((normalized, record) => {
		if (
			typeof record.dept === "string" &&
			typeof record.code === "string" &&
			typeof record.year === "number" &&
			typeof record.avg === "number" &&
			typeof record.pass === "number" &&
			typeof record.fail === "number"
		) {
			normalized.push({
				dept: record.dept,
				code: record.code,
				year: record.year,
				avg: record.avg,
				pass: record.pass,
				fail: record.fail,
			});
		}
		return normalized;
	}, []);
}

function normalizeFacilitiesInsightRecords(records: SearchResultRecord[]): FacilitiesInsightRecord[] {
	return records.reduce<FacilitiesInsightRecord[]>((normalized, record) => {
		if (
			typeof record.name === "string" &&
			record.name.length > 0 &&
			typeof record.building === "string" &&
			record.building.length > 0 &&
			typeof record.type === "string" &&
			record.type.length > 0 &&
			typeof record.seats === "number"
		) {
			normalized.push({
				name: record.name,
				building: record.building,
				type: record.type,
				seats: record.seats,
			});
		}
		return normalized;
	}, []);
}

function formatPercent(value: number): string {
	return `${(value * 100).toFixed(1)}%`;
}

function buildTickValues(minimum: number, maximum: number, count = 4): number[] {
	if (minimum === maximum) {
		return [minimum];
	}

	const step = (maximum - minimum) / count;
	return Array.from({ length: count + 1 }, (_, index) => minimum + step * index);
}

function getVisibleTrendLabelIndexes(pointCount: number, plotWidth: number): Set<number> {
	if (pointCount <= 1) {
		return new Set([0]);
	}

	const minimumLabelSpacing = 64;
	const maxVisibleLabels = Math.max(2, Math.floor(plotWidth / minimumLabelSpacing) + 1);

	if (pointCount <= maxVisibleLabels) {
		return new Set(Array.from({ length: pointCount }, (_, index) => index));
	}

	const visibleIndexes = new Set<number>([0, pointCount - 1]);
	const interval = Math.ceil((pointCount - 1) / (maxVisibleLabels - 1));

	for (let index = interval; index < pointCount - 1; index += interval) {
		visibleIndexes.add(index);
	}

	return visibleIndexes;
}

function TrendChart({ points, activePoint, onHover }: TrendChartProps) {
	if (points.length === 0) {
		return <div className="empty-state insight-empty-state">No trend data matches the current filters.</div>;
	}

	const width = 760;
	const height = 320;
	const margin = { top: 24, right: 24, bottom: 54, left: 56 };
	const plotWidth = width - margin.left - margin.right;
	const plotHeight = height - margin.top - margin.bottom;
	const averages = points.map((point) => point.average);
	const minAverage = Math.min(...averages);
	const maxAverage = Math.max(...averages);
	const yPadding = Math.max((maxAverage - minAverage) * 0.15, 1);
	const yMin = Number((minAverage - yPadding).toFixed(1));
	const yMax = Number((maxAverage + yPadding).toFixed(1));
	const visibleLabelIndexes = getVisibleTrendLabelIndexes(points.length, plotWidth);

	const xForIndex = (index: number): number => {
		if (points.length === 1) {
			return margin.left + plotWidth / 2;
		}

		return margin.left + (index / (points.length - 1)) * plotWidth;
	};

	const yFor = (average: number): number => {
		if (yMin === yMax) {
			return margin.top + plotHeight / 2;
		}

		return margin.top + plotHeight - ((average - yMin) / (yMax - yMin)) * plotHeight;
	};

	const pathData = points
		.map(
			(point, index) => `${index === 0 ? "M" : "L"} ${xForIndex(index).toFixed(2)} ${yFor(point.average).toFixed(2)}`
		)
		.join(" ");

	const yTicks = buildTickValues(yMin, yMax);

	return (
		<svg viewBox={`0 0 ${width} ${height}`} className="insight-chart" role="img" aria-label="Course performance trend">
			<line x1={margin.left} y1={margin.top} x2={margin.left} y2={margin.top + plotHeight} className="insight-axis" />
			<line
				x1={margin.left}
				y1={margin.top + plotHeight}
				x2={margin.left + plotWidth}
				y2={margin.top + plotHeight}
				className="insight-axis"
			/>

			{yTicks.map((tick) => {
				const y = yFor(tick);
				return (
					<g key={`y-${tick}`}>
						<line x1={margin.left} y1={y} x2={margin.left + plotWidth} y2={y} className="insight-gridline" />
						<text x={margin.left - 10} y={y + 4} textAnchor="end" className="insight-axis-label">
							{tick.toFixed(1)}
						</text>
					</g>
				);
			})}

			{points.map((point, index) => {
				if (!visibleLabelIndexes.has(index)) {
					return null;
				}

				const textAnchor = index === 0 ? "start" : index === points.length - 1 ? "end" : "middle";
				return (
					<text
						key={`x-${point.year}`}
						x={xForIndex(index)}
						y={margin.top + plotHeight + 28}
						textAnchor={textAnchor}
						className="insight-axis-label"
					>
						{point.year}
					</text>
				);
			})}

			<path d={pathData} fill="none" className="insight-line insight-line-course" />

			{points.map((point, index) => {
				const isActive = activePoint?.year === point.year;
				return (
					<g key={point.year}>
						<title>{`${point.year}: ${point.average.toFixed(1)} average across ${point.sections} sections`}</title>
						{isActive ? (
							<circle
								cx={xForIndex(index)}
								cy={yFor(point.average)}
								r={10}
								className="insight-point-halo"
								pointerEvents="none"
							/>
						) : null}
						<circle
							cx={xForIndex(index)}
							cy={yFor(point.average)}
							r={5}
							className={`insight-point ${isActive ? "insight-point-active" : ""}`}
							pointerEvents="none"
						/>
						<circle
							cx={xForIndex(index)}
							cy={yFor(point.average)}
							r={12}
							className="insight-point-hit-area"
							tabIndex={0}
							aria-label={`Year ${point.year}, average ${point.average.toFixed(1)}, ${point.sections} sections`}
							onMouseEnter={() => onHover(point)}
							onMouseLeave={() => onHover(null)}
							onFocus={() => onHover(point)}
							onBlur={() => onHover(null)}
						/>
					</g>
				);
			})}
		</svg>
	);
}

function RiskChart({ items, activeItem, onHover }: RiskChartProps) {
	if (items.length === 0) {
		return <div className="empty-state insight-empty-state">No course hotspots match the current filters.</div>;
	}

	const width = 760;
	const height = Math.max(260, items.length * 44 + 70);
	const margin = { top: 18, right: 48, bottom: 34, left: 124 };
	const plotWidth = width - margin.left - margin.right;
	const plotHeight = height - margin.top - margin.bottom;
	const axisMaximum = Math.max(...items.map((item) => item.failRate), 0.05) * 1.1;
	const barSlotHeight = plotHeight / items.length;
	const barHeight = Math.min(26, barSlotHeight - 10);
	const xTicks = buildTickValues(0, axisMaximum);

	const xFor = (value: number): number => margin.left + (value / axisMaximum) * plotWidth;

	return (
		<svg viewBox={`0 0 ${width} ${height}`} className="insight-chart" role="img" aria-label="Course risk hotspots">
			<line x1={margin.left} y1={margin.top} x2={margin.left} y2={margin.top + plotHeight} className="insight-axis" />
			<line
				x1={margin.left}
				y1={margin.top + plotHeight}
				x2={margin.left + plotWidth}
				y2={margin.top + plotHeight}
				className="insight-axis"
			/>

			{xTicks.map((tick) => (
				<g key={`risk-tick-${tick}`}>
					<line
						x1={xFor(tick)}
						y1={margin.top}
						x2={xFor(tick)}
						y2={margin.top + plotHeight}
						className="insight-gridline"
					/>
					<text x={xFor(tick)} y={margin.top + plotHeight + 22} textAnchor="middle" className="insight-axis-label">
						{formatPercent(tick)}
					</text>
				</g>
			))}

			{items.map((item, index) => {
				const y = margin.top + index * barSlotHeight + (barSlotHeight - barHeight) / 2;
				const isActive = activeItem?.dept === item.dept && activeItem.code === item.code;
				return (
					<g
						key={`${item.dept}-${item.code}`}
						onMouseEnter={() => onHover(item)}
						onMouseLeave={() => onHover(null)}
						onFocus={() => onHover(item)}
						onBlur={() => onHover(null)}
					>
						<title>{`${item.dept.toUpperCase()} ${item.code}: ${formatPercent(item.failRate)} fail rate across ${item.sections} sections`}</title>
						<text x={margin.left - 12} y={y + barHeight / 2 + 4} textAnchor="end" className="insight-bar-label">
							{`${item.dept.toUpperCase()} ${item.code}`}
						</text>
						<rect
							x={margin.left}
							y={y}
							width={xFor(item.failRate) - margin.left}
							height={barHeight}
							className={`insight-bar ${isActive ? "insight-bar-active" : ""}`}
							tabIndex={0}
						/>
						<text x={xFor(item.failRate) + 10} y={y + barHeight / 2 + 4} className="insight-value-label">
							{formatPercent(item.failRate)}
						</text>
					</g>
				);
			})}
		</svg>
	);
}

function CapacityChart({ items, visibleTypes, colorByType, activeSegment, onHover }: CapacityChartProps) {
	if (items.length === 0) {
		return <div className="empty-state insight-empty-state">No facilities match the current filters.</div>;
	}

	const width = 760;
	const height = Math.max(260, items.length * 48 + 90);
	const margin = { top: 18, right: 54, bottom: 36, left: 168 };
	const plotWidth = width - margin.left - margin.right;
	const plotHeight = height - margin.top - margin.bottom;
	const maximumSeats = Math.max(...items.map((item) => item.totalSeats));
	const xTicks = buildTickValues(0, maximumSeats, 4);
	const rowHeight = plotHeight / items.length;
	const barHeight = Math.min(28, rowHeight - 12);

	const xFor = (value: number): number => margin.left + (value / maximumSeats) * plotWidth;

	return (
		<div className="capacity-chart-shell">
			<div className="insight-legend">
				{visibleTypes.map((type) => (
					<div key={type} className="insight-legend-item">
						<span className="insight-legend-swatch" style={{ backgroundColor: colorByType[type] }} />
						<span>{type}</span>
					</div>
				))}
			</div>

			<svg viewBox={`0 0 ${width} ${height}`} className="insight-chart" role="img" aria-label="Facilities capacity mix">
				<line x1={margin.left} y1={margin.top} x2={margin.left} y2={margin.top + plotHeight} className="insight-axis" />
				<line
					x1={margin.left}
					y1={margin.top + plotHeight}
					x2={margin.left + plotWidth}
					y2={margin.top + plotHeight}
					className="insight-axis"
				/>

				{xTicks.map((tick) => (
					<g key={`capacity-tick-${tick}`}>
						<line
							x1={xFor(tick)}
							y1={margin.top}
							x2={xFor(tick)}
							y2={margin.top + plotHeight}
							className="insight-gridline"
						/>
						<text x={xFor(tick)} y={margin.top + plotHeight + 22} textAnchor="middle" className="insight-axis-label">
							{Math.round(tick)}
						</text>
					</g>
				))}

				{items.map((item, index) => {
					const y = margin.top + index * rowHeight + (rowHeight - barHeight) / 2;
					let cursor = margin.left;
					return (
						<g key={item.building}>
							<text x={margin.left - 12} y={y + barHeight / 2 + 4} textAnchor="end" className="insight-bar-label">
								{item.building}
							</text>
							{item.segments.map((segment) => {
								const widthValue = (segment.seats / maximumSeats) * plotWidth;
								const hoverState: CapacityHoverState = {
									building: item.building,
									name: item.name,
									type: segment.type,
									seats: segment.seats,
									totalSeats: item.totalSeats,
									rooms: segment.rooms,
								};
								const isActive = activeSegment?.building === item.building && activeSegment.type === segment.type;
								const segmentX = cursor;
								cursor += widthValue;
								return (
									<g
										key={`${item.building}-${segment.type}`}
										onMouseEnter={() => onHover(hoverState)}
										onMouseLeave={() => onHover(null)}
										onFocus={() => onHover(hoverState)}
										onBlur={() => onHover(null)}
									>
										<title>{`${item.building} ${segment.type}: ${segment.seats} seats across ${segment.rooms} rooms`}</title>
										<rect
											x={segmentX}
											y={y}
											width={widthValue}
											height={barHeight}
											rx={3}
											fill={colorByType[segment.type]}
											className={isActive ? "insight-segment-active" : ""}
											tabIndex={0}
										/>
									</g>
								);
							})}
							<text x={xFor(item.totalSeats) + 10} y={y + barHeight / 2 + 4} className="insight-value-label">
								{item.totalSeats}
							</text>
						</g>
					);
				})}
			</svg>
		</div>
	);
}

export default function InsightsPanel() {
	const [courseRecords, setCourseRecords] = useState<CourseInsightRecord[]>([]);
	const [facilitiesRecords, setFacilitiesRecords] = useState<FacilitiesInsightRecord[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [trendDepartment, setTrendDepartment] = useState("");
	const [trendCourseCode, setTrendCourseCode] = useState(ALL_OPTION);
	const [riskDepartment, setRiskDepartment] = useState("");
	const [riskYear, setRiskYear] = useState(ALL_OPTION);
	const [riskTopCount, setRiskTopCount] = useState(8);
	const [capacityRoomType, setCapacityRoomType] = useState(ALL_OPTION);
	const [capacityTopCount, setCapacityTopCount] = useState(8);
	const [activeTrendPoint, setActiveTrendPoint] = useState<TrendPoint | null>(null);
	const [activeRiskItem, setActiveRiskItem] = useState<RiskHotspot | null>(null);
	const [activeCapacitySegment, setActiveCapacitySegment] = useState<CapacityHoverState | null>(null);

	useEffect(() => {
		let mounted = true;

		const loadInsights = async (): Promise<void> => {
			setLoading(true);
			setError(null);

			try {
				const [courseResults, facilitiesResults] = await Promise.all([
					executeSearchV2(COURSE_INSIGHTS_QUERY),
					executeSearchV2(FACILITIES_INSIGHTS_QUERY),
				]);

				if (!mounted) {
					return;
				}

				setCourseRecords(normalizeCourseInsightRecords(courseResults));
				setFacilitiesRecords(normalizeFacilitiesInsightRecords(facilitiesResults));
			} catch (loadError) {
				if (!mounted) {
					return;
				}
				const message = loadError instanceof Error ? loadError.message : "Unable to load insights";
				setError(message);
			} finally {
				if (mounted) {
					setLoading(false);
				}
			}
		};

		void loadInsights();

		return () => {
			mounted = false;
		};
	}, []);

	const departments = useMemo(() => getUniqueDepartments(courseRecords), [courseRecords]);
	const trendCourseCodes = useMemo(
		() => (trendDepartment ? getCourseCodesForDepartment(courseRecords, trendDepartment) : []),
		[courseRecords, trendDepartment]
	);
	const riskYears = useMemo(
		() => getUniqueYears(courseRecords, riskDepartment || undefined),
		[courseRecords, riskDepartment]
	);
	const roomTypes = useMemo(() => getUniqueRoomTypes(facilitiesRecords), [facilitiesRecords]);

	useEffect(() => {
		if (!trendDepartment && departments.length > 0) {
			setTrendDepartment(departments[0]);
		}
		if (!riskDepartment && departments.length > 0) {
			setRiskDepartment(departments[0]);
		}
	}, [departments, riskDepartment, trendDepartment]);

	useEffect(() => {
		if (trendCourseCode !== ALL_OPTION && !trendCourseCodes.includes(trendCourseCode)) {
			setTrendCourseCode(ALL_OPTION);
		}
	}, [trendCourseCode, trendCourseCodes]);

	useEffect(() => {
		if (riskYear !== ALL_OPTION && !riskYears.includes(Number(riskYear))) {
			setRiskYear(ALL_OPTION);
		}
	}, [riskYear, riskYears]);

	useEffect(() => {
		if (capacityRoomType !== ALL_OPTION && !roomTypes.includes(capacityRoomType)) {
			setCapacityRoomType(ALL_OPTION);
		}
	}, [capacityRoomType, roomTypes]);

	const trendPoints = useMemo(
		() =>
			buildCoursePerformanceTrend(courseRecords, {
				department: trendDepartment || undefined,
				code: trendCourseCode === ALL_OPTION ? undefined : trendCourseCode,
			}),
		[courseRecords, trendCourseCode, trendDepartment]
	);

	const riskHotspots = useMemo(
		() =>
			buildCourseRiskHotspots(courseRecords, {
				department: riskDepartment || undefined,
				year: riskYear === ALL_OPTION ? undefined : Number(riskYear),
				topCount: riskTopCount,
			}),
		[courseRecords, riskDepartment, riskTopCount, riskYear]
	);

	const capacityBuildings = useMemo(
		() =>
			buildFacilitiesCapacityMix(facilitiesRecords, {
				roomType: capacityRoomType === ALL_OPTION ? undefined : capacityRoomType,
				topCount: capacityTopCount,
			}),
		[capacityRoomType, capacityTopCount, facilitiesRecords]
	);

	const visibleCapacityTypes = useMemo(() => {
		const totals = new Map<string, number>();
		for (const building of capacityBuildings) {
			for (const segment of building.segments) {
				totals.set(segment.type, (totals.get(segment.type) ?? 0) + segment.seats);
			}
		}

		return Array.from(totals.entries())
			.sort((left, right) => right[1] - left[1])
			.map(([type]) => type);
	}, [capacityBuildings]);

	const colorByType = useMemo(() => {
		return visibleCapacityTypes.reduce<Record<string, string>>((colors, type, index) => {
			colors[type] = INSIGHT_COLORS[index % INSIGHT_COLORS.length];
			return colors;
		}, {});
	}, [visibleCapacityTypes]);

	const totalCourses = useMemo(
		() => new Set(courseRecords.map((record) => `${record.dept}:${record.code}`)).size,
		[courseRecords]
	);
	const totalBuildings = useMemo(
		() => new Set(facilitiesRecords.map((record) => record.building)).size,
		[facilitiesRecords]
	);

	if (loading) {
		return (
			<div className="app-content app-content-insights">
				<section className="column insight-panel insight-panel-wide">
					<div className="column-header">
						<h2>Insights</h2>
					</div>
					<div className="loading">Loading backend data for the insights dashboard...</div>
				</section>
			</div>
		);
	}

	if (error) {
		return (
			<div className="app-content app-content-insights">
				<section className="column insight-panel insight-panel-wide">
					<div className="column-header">
						<h2>Insights</h2>
					</div>
					<div className="error">{error}</div>
				</section>
			</div>
		);
	}

	return (
		<div className="app-content app-content-insights">
			<section className="column insight-panel insight-panel-wide">
				<div className="column-header">
					<h2>Insights Dashboard</h2>
				</div>
				<div className="insight-overview">
					<div className="insight-overview-copy">
						<h3>Backend-sourced planning signals</h3>
						<p>
							The dashboard uses two live backend searches and aggregates the results in the browser. Department
							filters, hover details, and building breakdowns update without requiring any manual data upload.
						</p>
					</div>
					<div className="insight-overview-metrics">
						<div className="insight-overview-stat">
							<span className="insight-overview-value">{courseRecords.length}</span>
							<span className="insight-overview-label">course sections analyzed</span>
						</div>
						<div className="insight-overview-stat">
							<span className="insight-overview-value">{totalCourses}</span>
							<span className="insight-overview-label">distinct courses</span>
						</div>
						<div className="insight-overview-stat">
							<span className="insight-overview-value">{facilitiesRecords.length}</span>
							<span className="insight-overview-label">rooms with capacity data</span>
						</div>
						<div className="insight-overview-stat">
							<span className="insight-overview-value">{totalBuildings}</span>
							<span className="insight-overview-label">buildings represented</span>
						</div>
					</div>
				</div>
			</section>

			<section className="column insight-panel insight-panel-wide">
				<div className="column-header">
					<div>
						<h2>Course Performance Trend</h2>
						<p className="insight-subtitle">Average section grades by year for the selected department and course.</p>
					</div>
				</div>
				<div className="insight-controls">
					<label className="insight-control">
						<span>Department</span>
						<select value={trendDepartment} onChange={(event) => setTrendDepartment(event.target.value)}>
							{departments.map((department) => (
								<option key={department} value={department}>
									{department.toUpperCase()}
								</option>
							))}
						</select>
					</label>
					<label className="insight-control">
						<span>Course</span>
						<select value={trendCourseCode} onChange={(event) => setTrendCourseCode(event.target.value)}>
							<option value={ALL_OPTION}>All courses in {trendDepartment.toUpperCase()}</option>
							{trendCourseCodes.map((code) => (
								<option key={code} value={code}>
									{code}
								</option>
							))}
						</select>
					</label>
				</div>
				<div className="insight-detail-panel">
					{activeTrendPoint ? (
						<>
							<strong>{activeTrendPoint.year}</strong> averaged <strong>{activeTrendPoint.average.toFixed(1)}</strong>{" "}
							across <strong>{activeTrendPoint.sections}</strong> sections.
						</>
					) : (
						<>
							Showing <strong>{trendPoints.length}</strong> yearly checkpoints for{" "}
							<strong>
								{trendDepartment.toUpperCase()}
								{trendCourseCode === ALL_OPTION ? "" : ` ${trendCourseCode}`}
							</strong>
							.
						</>
					)}
				</div>
				<div className="insight-chart-frame">
					<TrendChart points={trendPoints} activePoint={activeTrendPoint} onHover={setActiveTrendPoint} />
				</div>
			</section>

			<section className="column insight-panel">
				<div className="column-header">
					<div>
						<h2>Course Risk Hotspots</h2>
						<p className="insight-subtitle">
							Courses with the highest fail rate after filtering by department and year.
						</p>
					</div>
				</div>
				<div className="insight-controls">
					<label className="insight-control">
						<span>Department</span>
						<select value={riskDepartment} onChange={(event) => setRiskDepartment(event.target.value)}>
							{departments.map((department) => (
								<option key={department} value={department}>
									{department.toUpperCase()}
								</option>
							))}
						</select>
					</label>
					<label className="insight-control">
						<span>Year</span>
						<select value={riskYear} onChange={(event) => setRiskYear(event.target.value)}>
							<option value={ALL_OPTION}>All years</option>
							{riskYears.map((year) => (
								<option key={year} value={year}>
									{year}
								</option>
							))}
						</select>
					</label>
					<label className="insight-control">
						<span>Top courses</span>
						<select value={riskTopCount} onChange={(event) => setRiskTopCount(Number(event.target.value))}>
							{TOP_COUNT_OPTIONS.map((option) => (
								<option key={option} value={option}>
									Top {option}
								</option>
							))}
						</select>
					</label>
				</div>
				<div className="insight-detail-panel">
					{activeRiskItem ? (
						<>
							<strong>
								{activeRiskItem.dept.toUpperCase()} {activeRiskItem.code}
							</strong>{" "}
							has a <strong>{formatPercent(activeRiskItem.failRate)}</strong> fail rate across{" "}
							<strong>{activeRiskItem.enrollment}</strong> enrolled students.
						</>
					) : (
						<>
							Comparing the highest-risk courses for <strong>{riskDepartment.toUpperCase()}</strong>{" "}
							{riskYear === ALL_OPTION ? "across all years" : `in ${riskYear}`}.
						</>
					)}
				</div>
				<div className="insight-chart-frame">
					<RiskChart items={riskHotspots} activeItem={activeRiskItem} onHover={setActiveRiskItem} />
				</div>
			</section>

			<section className="column insight-panel">
				<div className="column-header">
					<div>
						<h2>Facilities Capacity Mix</h2>
						<p className="insight-subtitle">Seat capacity by building, broken down by room type.</p>
					</div>
				</div>
				<div className="insight-controls">
					<label className="insight-control">
						<span>Room type</span>
						<select value={capacityRoomType} onChange={(event) => setCapacityRoomType(event.target.value)}>
							<option value={ALL_OPTION}>All room types</option>
							{roomTypes.map((roomType) => (
								<option key={roomType} value={roomType}>
									{roomType}
								</option>
							))}
						</select>
					</label>
					<label className="insight-control">
						<span>Top buildings</span>
						<select value={capacityTopCount} onChange={(event) => setCapacityTopCount(Number(event.target.value))}>
							{TOP_COUNT_OPTIONS.map((option) => (
								<option key={option} value={option}>
									Top {option}
								</option>
							))}
						</select>
					</label>
				</div>
				<div className="insight-detail-panel">
					{activeCapacitySegment ? (
						<>
							<strong>{activeCapacitySegment.building}</strong> ({activeCapacitySegment.name}) dedicates{" "}
							<strong>{activeCapacitySegment.seats}</strong> seats to <strong>{activeCapacitySegment.type}</strong>{" "}
							rooms, out of <strong>{activeCapacitySegment.totalSeats}</strong> total seats in the building.
						</>
					) : (
						<>
							Showing the largest buildings by seats{" "}
							{capacityRoomType === ALL_OPTION ? "across all room types" : `for ${capacityRoomType} rooms only`}.
						</>
					)}
				</div>
				<div className="insight-chart-frame">
					<CapacityChart
						items={capacityBuildings}
						visibleTypes={visibleCapacityTypes}
						colorByType={colorByType}
						activeSegment={activeCapacitySegment}
						onHover={setActiveCapacitySegment}
					/>
				</div>
			</section>
		</div>
	);
}
