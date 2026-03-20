import { FormEvent, useEffect, useRef, useState } from "react";
import { getDatasetJob, uploadDataset } from "../api/uniflow";
import type {
	CourseOfferingsDatasetStats,
	DatasetKind,
	DatasetStats,
	DatasetStatus,
	FacilitiesDatasetStats,
} from "../types";

const POLL_INTERVAL_MS = 750;
const MAX_POLL_ATTEMPTS = 120;

interface Props {
	onCompleted?: (kind: DatasetKind) => void;
}

interface ApiErrorLike {
	error?: string;
	message?: string;
	fields?: Record<string, string>;
}

const sleep = async (durationMs: number): Promise<void> => {
	await new Promise((resolve) => setTimeout(resolve, durationMs));
};

const isApiErrorLike = (value: unknown): value is ApiErrorLike => {
	if (typeof value !== "object" || value === null) {
		return false;
	}
	const candidate = value as ApiErrorLike;
	return typeof candidate.message === "string" || typeof candidate.error === "string";
};

const formatError = (error: unknown): string => {
	if (!isApiErrorLike(error)) {
		return "Request failed";
	}

	if (error.fields && Object.keys(error.fields).length > 0) {
		const fieldMessage = Object.entries(error.fields)
			.map(([field, message]) => `${field}: ${message}`)
			.join(", ");
		return `${error.message ?? error.error ?? "Validation failed"} (${fieldMessage})`;
	}

	return error.message ?? error.error ?? "Request failed";
};

const DATASET_KIND_OPTIONS: Array<{ value: DatasetKind; label: string; description: string }> = [
	{
		value: "course_offerings",
		label: "Course offerings",
		description: "Ingest courses and sections from the offerings archive.",
	},
	{
		value: "facilities",
		label: "Facilities",
		description: "Ingest buildings and rooms from the campus archive.",
	},
];

const statsEntries = (kind: DatasetKind, stats: DatasetStats): Array<[string, number]> => {
	if (kind === "facilities") {
		const facilitiesStats = stats as FacilitiesDatasetStats;
		return [
			["buildings_added", facilitiesStats.buildings_added],
			["buildings_modified", facilitiesStats.buildings_modified],
			["rooms_added", facilitiesStats.rooms_added],
			["rooms_modified", facilitiesStats.rooms_modified],
		];
	}

	const courseStats = stats as CourseOfferingsDatasetStats;
	return [
		["files_total", courseStats.files_total],
		["files_processed", courseStats.files_processed],
		["files_skipped", courseStats.files_skipped],
		["courses_seen", courseStats.courses_seen],
		["courses_added", courseStats.courses_added],
		["courses_modified", courseStats.courses_modified],
		["sections_seen", courseStats.sections_seen],
		["sections_added", courseStats.sections_added],
		["sections_modified", courseStats.sections_modified],
	];
};

export default function BulkUploadPanel({ onCompleted }: Props) {
	const [file, setFile] = useState<File | null>(null);
	const [datasetKind, setDatasetKind] = useState<DatasetKind>("course_offerings");
	const [submitting, setSubmitting] = useState(false);
	const [polling, setPolling] = useState(false);
	const [jobId, setJobId] = useState<string | null>(null);
	const [jobKind, setJobKind] = useState<DatasetKind | null>(null);
	const [jobStatus, setJobStatus] = useState<DatasetStatus | null>(null);
	const [message, setMessage] = useState<string>("");
	const [stats, setStats] = useState<DatasetStats | null>(null);
	const [error, setError] = useState<string | null>(null);
	const mountedRef = useRef(true);

	useEffect(() => {
		return () => {
			mountedRef.current = false;
		};
	}, []);

	const pollJobStatus = async (id: string): Promise<void> => {
		for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
			const job = await getDatasetJob(id);
			if (!mountedRef.current) {
				return;
			}

			setJobStatus(job.status);
			setJobKind(job.kind);
			setMessage(job.message);
			setStats(job.stats);

			if (job.status === "completed") {
				setPolling(false);
				onCompleted?.(job.kind);
				return;
			}

			if (job.status === "failed") {
				setPolling(false);
				return;
			}

			if (attempt < MAX_POLL_ATTEMPTS - 1) {
				await sleep(POLL_INTERVAL_MS);
			}
		}

		if (!mountedRef.current) {
			return;
		}
		setPolling(false);
		setError("Timed out waiting for dataset processing to finish");
	};

	const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
		event.preventDefault();
		if (!file) {
			return;
		}

		setSubmitting(true);
		setError(null);
		setJobId(null);
		setJobKind(null);
		setJobStatus(null);
		setMessage("");
		setStats(null);

		try {
			const accepted = await uploadDataset(file, datasetKind);
			if (!mountedRef.current) {
				return;
			}

			setJobId(accepted.id);
			setJobKind(accepted.kind);
			setJobStatus(accepted.status);
			setMessage(accepted.message);
			setPolling(true);
			await pollJobStatus(accepted.id);
		} catch (submitError) {
			if (mountedRef.current) {
				setPolling(false);
				setError(formatError(submitError));
			}
		} finally {
			if (mountedRef.current) {
				setSubmitting(false);
			}
		}
	};

	return (
		<section className="bulk-upload-panel">
			<div className="bulk-upload-header">
				<h2>Bulk Upload</h2>
				<p>Upload either a course-offerings archive or a facilities archive through the v2 dataset API.</p>
			</div>

			<form className="bulk-upload-form" onSubmit={handleSubmit}>
				<div className="bulk-upload-kind-row">
					<label className="bulk-upload-kind-label" htmlFor="dataset-kind">
						Dataset kind
					</label>
					<select
						id="dataset-kind"
						className="bulk-upload-kind-select"
						value={datasetKind}
						disabled={submitting || polling}
						onChange={(event) => setDatasetKind(event.target.value as DatasetKind)}
					>
						{DATASET_KIND_OPTIONS.map((option) => (
							<option key={option.value} value={option.value}>
								{option.label}
							</option>
						))}
					</select>
				</div>
				<div className="bulk-upload-row">
					<input
						type="file"
						accept=".zip,application/zip"
						disabled={submitting || polling}
						onChange={(event) => setFile(event.target.files?.[0] ?? null)}
					/>
					<button className="btn btn-primary" type="submit" disabled={!file || submitting || polling}>
						{submitting ? "Uploading..." : polling ? "Processing..." : "Upload Dataset"}
					</button>
				</div>
				<p className="bulk-upload-note">
					{DATASET_KIND_OPTIONS.find((option) => option.value === datasetKind)?.description}
				</p>
			</form>

			{error && <div className="error bulk-upload-error">{error}</div>}

			{jobId && (
				<div className="dataset-status-card">
					<div className="dataset-status-header">
						<div className="dataset-status-meta">
							<span className="dataset-job-id">Job ID: {jobId}</span>
							{jobKind && <span className="dataset-job-kind">Kind: {jobKind}</span>}
						</div>
						{jobStatus && <span className={`status-badge status-${jobStatus}`}>{jobStatus}</span>}
					</div>
					{message && <p className="dataset-status-message">{message}</p>}
					{polling && <p className="dataset-status-polling">Checking status every 750ms...</p>}

					{stats && jobKind && jobStatus !== "processing" && (
						<div className="dataset-stats-grid">
							{statsEntries(jobKind, stats).map(([label, value]) => (
								<div key={label} className="dataset-stat-item">
									<span className="dataset-stat-label">{label}</span>
									<span className="dataset-stat-value">{value}</span>
								</div>
							))}
						</div>
					)}
				</div>
			)}
		</section>
	);
}
