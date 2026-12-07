import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import express from "express";
import dotenv from "dotenv";
import app from "./app.js";
import { connectDB } from "./lib/db.js";

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDistPath = path.resolve(__dirname, "../frontend/dist");

if (fs.existsSync(frontendDistPath)) {
	app.use(express.static(frontendDistPath));
	app.get("*", (req, res, next) => {
		if (req.path.startsWith("/api")) return next();
		return res.sendFile(path.join(frontendDistPath, "index.html"));
	});
}

connectDB()
	.then(() => {
		app.listen(PORT, "0.0.0.0", () => {
			console.log(`Server is running on http://0.0.0.0:${PORT}`);
		});
	})
	.catch((error) => {
		console.error("Failed to start server:", error);
		app.listen(PORT, "0.0.0.0", () => {
			console.log(`Server is running in fallback mode on http://0.0.0.0:${PORT}`);
		});
	});
