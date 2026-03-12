import { GeolocateAddress, Geolocation } from "./facilitiesTypes";

const GEOLOCATION_BASE_URL = "http://cs310.students.cs.ubc.ca:11316/api/v1/project_team085";

interface GeolocationResponse {
	lat?: unknown;
	lon?: unknown;
	error?: unknown;
}

const isFiniteNumber = (value: unknown): value is number => {
	return typeof value === "number" && Number.isFinite(value);
};

const buildGeolocationUrl = (address: string): string => {
	return `${GEOLOCATION_BASE_URL}/${encodeURIComponent(address)}`;
};

const toGeolocation = (payload: GeolocationResponse): Geolocation | null => {
	if (payload.error !== undefined) {
		return null;
	}

	if (!isFiniteNumber(payload.lat) || !isFiniteNumber(payload.lon)) {
		return null;
	}

	return { lat: payload.lat, lon: payload.lon };
};

export const geolocateAddress: GeolocateAddress = async (address: string): Promise<Geolocation | null> => {
	try {
		const response = await fetch(buildGeolocationUrl(address));
		if (!response.ok) {
			return null;
		}

		const payload = (await response.json()) as GeolocationResponse;
		return toGeolocation(payload);
	} catch {
		return null;
	}
};
