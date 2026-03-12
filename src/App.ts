import fs from "fs/promises";
import express from "express";
import cors from "cors";
import { API_V1_BASE_URL, API_V2_BASE_URL } from "./helpers/reqResConstsHelpers";

/**
 * Express application.
 */
export type Application = ReturnType<typeof express>;

/**
 * Configuration options for the application.
 */
export type AppConfig = {
	/**
	 * The directory where application data will be stored enabling the application to persist data between restarts.
	 *
	 * @internal
	 * During autograding, the directory will be deleted as a means to reset the application data between tests.
	 */
	readonly datadir: string;
};

/**
 * Initializes the application.
 */
export async function createApp(config: AppConfig): Promise<Application> {
	const app = express();

	const { datadir } = config;

	// Ensure the data directory exists
	await fs.mkdir(datadir, { recursive: true });

	// Make files in ../frontend/public accessible at http://localhost:<port>/
	app.use(express.static("frontend/public"));

	// Register middleware to parse request before passing them to request handlers
	// Note: JSON parser must be place before raw parser because of wildcard matching done by raw parser below
	app.use(express.json());
	app.use(express.raw({ type: "application/*", limit: "10mb" }));
	app.use(cors());

	// Root API route
	const courseRouter = require("./routes/courseRoute").default;
	const searchRouter = require("./routes/searchRoute").default;
	const datasetRouter = require("./routes/datasetRoute").default;
	const buildingRouter = require("./routes/buildingRoute").default;
	app.use(`${API_V1_BASE_URL}`, [courseRouter, datasetRouter, searchRouter]);
	app.use(`${API_V2_BASE_URL}`, [buildingRouter, datasetRouter, searchRouter]);

	// Basic message to verify REST API is available
	// You can see the message by going to http://localhost:<port>/api
	app.get("/api", (_req, res) => {
		res.send("App is running!");
	});

	return app;
}
