import { FormEvent, useEffect, useRef, useState } from "react";
import { getDatasetJob, uploadDataset } from "../api/uniflow";
import type { DatasetStats, DatasetStatus } from "../types";

const POLL_INTERVAL_MS = 750;
const MAX_POLL_ATTEMPTS = 120;

interface Props {
	onCompleted?: () => void;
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

const statsEntries = (stats: DatasetStats): Array<[string, number]> => {
	return [
		["files_total", stats.files_total],
		["files_processed", stats.files_processed],
		["files_skipped", stats.files_skipped],
		["courses_seen", stats.courses_seen],
		["courses_added", stats.courses_added],
		["courses_modified", stats.courses_modified],
		["sections_seen", stats.sections_seen],
		["sections_added", stats.sections_added],
		["sections_modified", stats.sections_modified],
	];
};

export default function BulkUploadPanel({ onCompleted }: Props) {
	const [file, setFile] = useState<File | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [polling, setPolling] = useState(false);
	const [jobId, setJobId] = useState<string | null>(null);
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
			setMessage(job.message);
			setStats(job.stats);

			if (job.status === "completed") {
				setPolling(false);
				onCompleted?.();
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
		setJobStatus(null);
		setMessage("");
		setStats(null);

		try {
			const accepted = await uploadDataset(file);
			if (!mountedRef.current) {
				return;
			}

			setJobId(accepted.id);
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
				<p>Upload a zipped course-offerings dataset to ingest courses and sections.</p>
			</div>

			<form className="bulk-upload-form" onSubmit={handleSubmit}>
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
					Dataset kind is fixed to <code>course_offerings</code>.
				</p>
			</form>

			{error && <div className="error bulk-upload-error">{error}</div>}

			{jobId && (
				<div className="dataset-status-card">
					<div className="dataset-status-header">
						<span className="dataset-job-id">Job ID: {jobId}</span>
						{jobStatus && <span className={`status-badge status-${jobStatus}`}>{jobStatus}</span>}
					</div>
					{message && <p className="dataset-status-message">{message}</p>}
					{polling && <p className="dataset-status-polling">Checking status every 750ms...</p>}

					{stats && jobStatus !== "processing" && (
						<div className="dataset-stats-grid">
							{statsEntries(stats).map(([label, value]) => (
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
