import type { CourseInsightRecord, FacilitiesInsightRecord } from "../types";

const OVERALL_SECTION_YEAR = 1900;

export interface TrendPoint {
	year: number;
	average: number;
	sections: number;
}

export interface RiskHotspot {
	dept: string;
	code: string;
	failRate: number;
	failCount: number;
	enrollment: number;
	sections: number;
}

export interface CapacitySegment {
	type: string;
	seats: number;
	rooms: number;
}

export interface CapacityBuilding {
	building: string;
	name: string;
	totalSeats: number;
	rooms: number;
	segments: CapacitySegment[];
}

export const INSIGHT_COLORS = ["#667eea", "#4facfe", "#00b894", "#fdcb6e", "#e17055", "#6c5ce7", "#00cec9", "#e84393"];

export function sortTextValues(values: string[]): string[] {
	return [...values].sort((left, right) => left.localeCompare(right, "en", { sensitivity: "base" }));
}

export function getUniqueDepartments(records: CourseInsightRecord[]): string[] {
	return sortTextValues(Array.from(new Set(records.map((record) => record.dept))));
}

export function getCourseCodesForDepartment(records: CourseInsightRecord[], department: string): string[] {
	return sortTextValues(
		Array.from(new Set(records.filter((record) => record.dept === department).map((record) => record.code)))
	);
}

export function getUniqueYears(records: CourseInsightRecord[], department?: string): number[] {
	const filteredRecords = (department ? records.filter((record) => record.dept === department) : records).filter(
		(record) => record.year !== OVERALL_SECTION_YEAR
	);
	return Array.from(new Set(filteredRecords.map((record) => record.year))).sort((left, right) => left - right);
}

export function getUniqueRoomTypes(records: FacilitiesInsightRecord[]): string[] {
	return sortTextValues(Array.from(new Set(records.map((record) => record.type))));
}

export function buildCoursePerformanceTrend(
	records: CourseInsightRecord[],
	filters: { department?: string; code?: string }
): TrendPoint[] {
	const groups = new Map<number, { totalAverage: number; sections: number }>();

	for (const record of records) {
		if (record.year === OVERALL_SECTION_YEAR) {
			continue;
		}
		if (filters.department && record.dept !== filters.department) {
			continue;
		}
		if (filters.code && record.code !== filters.code) {
			continue;
		}

		const existing = groups.get(record.year) ?? { totalAverage: 0, sections: 0 };
		existing.totalAverage += record.avg;
		existing.sections += 1;
		groups.set(record.year, existing);
	}

	return Array.from(groups.entries())
		.sort(([leftYear], [rightYear]) => leftYear - rightYear)
		.map(([year, values]) => ({
			year,
			average: Number((values.totalAverage / values.sections).toFixed(1)),
			sections: values.sections,
		}));
}

export function buildCourseRiskHotspots(
	records: CourseInsightRecord[],
	filters: { department?: string; year?: number; topCount: number }
): RiskHotspot[] {
	const groups = new Map<string, RiskHotspot>();

	for (const record of records) {
		if (record.year === OVERALL_SECTION_YEAR) {
			continue;
		}
		if (filters.department && record.dept !== filters.department) {
			continue;
		}
		if (filters.year !== undefined && record.year !== filters.year) {
			continue;
		}

		const key = `${record.dept}:${record.code}`;
		const existing = groups.get(key) ?? {
			dept: record.dept,
			code: record.code,
			failRate: 0,
			failCount: 0,
			enrollment: 0,
			sections: 0,
		};
		existing.failCount += record.fail;
		existing.enrollment += record.pass + record.fail;
		existing.sections += 1;
		groups.set(key, existing);
	}

	return Array.from(groups.values())
		.map((group) => ({
			...group,
			failRate: group.enrollment > 0 ? group.failCount / group.enrollment : 0,
		}))
		.sort((left, right) => {
			if (right.failRate !== left.failRate) {
				return right.failRate - left.failRate;
			}
			if (right.failCount !== left.failCount) {
				return right.failCount - left.failCount;
			}
			return `${left.dept}${left.code}`.localeCompare(`${right.dept}${right.code}`, "en", { sensitivity: "base" });
		})
		.slice(0, filters.topCount);
}

export function buildFacilitiesCapacityMix(
	records: FacilitiesInsightRecord[],
	filters: { roomType?: string; topCount: number }
): CapacityBuilding[] {
	const groups = new Map<
		string,
		{
			building: string;
			name: string;
			totalSeats: number;
			rooms: number;
			segments: Map<string, CapacitySegment>;
		}
	>();

	for (const record of records) {
		if (filters.roomType && record.type !== filters.roomType) {
			continue;
		}

		const existing = groups.get(record.building) ?? {
			building: record.building,
			name: record.name,
			totalSeats: 0,
			rooms: 0,
			segments: new Map<string, CapacitySegment>(),
		};
		existing.totalSeats += record.seats;
		existing.rooms += 1;

		const segment = existing.segments.get(record.type) ?? {
			type: record.type,
			seats: 0,
			rooms: 0,
		};
		segment.seats += record.seats;
		segment.rooms += 1;
		existing.segments.set(record.type, segment);
		groups.set(record.building, existing);
	}

	return Array.from(groups.values())
		.map((group) => ({
			building: group.building,
			name: group.name,
			totalSeats: group.totalSeats,
			rooms: group.rooms,
			segments: Array.from(group.segments.values()).sort((left, right) => {
				if (right.seats !== left.seats) {
					return right.seats - left.seats;
				}
				return left.type.localeCompare(right.type, "en", { sensitivity: "base" });
			}),
		}))
		.sort((left, right) => {
			if (right.totalSeats !== left.totalSeats) {
				return right.totalSeats - left.totalSeats;
			}
			return left.building.localeCompare(right.building, "en", { sensitivity: "base" });
		})
		.slice(0, filters.topCount);
}
