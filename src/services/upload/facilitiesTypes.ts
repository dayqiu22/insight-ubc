export type FacilitiesIngestErrorCode = "INVALID_ZIP" | "MISSING_INDEX" | "INVALID_INDEX" | "MISSING_BUILDING_TABLE";

export interface FacilitiesIngestError {
	code: FacilitiesIngestErrorCode;
	message: string;
}

export interface ExtractedFacilityRoom {
	number: string;
	seats: string;
	furniture: string;
	type: string;
	href: string;
}

export interface ExtractedFacilityBuilding {
	shortname: string;
	fullname: string;
	address: string;
	rooms: ExtractedFacilityRoom[];
}

export interface FacilitiesParseSuccess {
	ok: true;
	buildings: ExtractedFacilityBuilding[];
}

export interface FacilitiesParseFailure {
	ok: false;
	error: FacilitiesIngestError;
}

export type FacilitiesParseResult = FacilitiesParseSuccess | FacilitiesParseFailure;

export interface FacilitiesIngestApplyStats {
	buildings_added: number;
	buildings_modified: number;
	rooms_added: number;
	rooms_modified: number;
}

export interface Geolocation {
	lat: number;
	lon: number;
}

export type GeolocateAddress = (address: string) => Promise<Geolocation | null>;
