const toUrlString = (input: RequestInfo | URL): string => {
	if (typeof input === "string") {
		return input;
	}
	if (input instanceof URL) {
		return input.toString();
	}
	return input.url;
};

export const jsonResponse = (payload: unknown, status = 200): Response => {
	return new Response(JSON.stringify(payload), {
		status,
		headers: { "Content-Type": "application/json" },
	});
};

export const installFetchStub = (handler: (url: string) => Promise<Response>): (() => void) => {
	const originalFetch = global.fetch;
	global.fetch = (async (input: RequestInfo | URL): Promise<Response> => {
		return handler(toUrlString(input));
	}) as typeof fetch;

	return () => {
		global.fetch = originalFetch;
	};
};
