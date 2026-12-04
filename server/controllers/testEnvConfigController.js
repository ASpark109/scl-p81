import fs from "fs";
import path from "path";

import { fileURLToPath } from "url";

import { resolveInside } from "../utils/safePath.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEST_CONFIGS_DIR = path.join(__dirname, "../testconfigs");

export const getTestEnvironmentConfigNames = async (req, res) => {
    try {
        const files = await fs.promises.readdir(TEST_CONFIGS_DIR);
        const fileNamesWithoutExt = files
            .filter(file => path.extname(file) === ".json")
            .map(file => path.parse(file).name)
            .sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));

        res.json({ fileNames: fileNamesWithoutExt });
    } catch (err) {
        console.error("Error listing test configs:", err);
        res.status(500).json({ error: "Failed to get list of filenames" });
    }
};

export const getTestEnvironmentConfig = async (req, res) => {
    const { filename } = req.query;

    const filePath = resolveInside(TEST_CONFIGS_DIR, filename);
    if (!filePath || path.extname(filePath) !== ".json") {
        return res.status(400).json({ error: "Invalid filename" });
    }

    let text;
    try {
        text = await fs.promises.readFile(filePath, "utf-8");
    } catch (err) {
        if (err.code === "ENOENT")
            return res.status(404).json({ error: "File cannot be found or does not exist" });

        console.error("Error reading test config:", err);
        return res.status(500).json({ error: "Failed to read file" });
    }

    try {
        res.json({ configData: JSON.parse(text) });
    } catch (err) {
        console.error(`Invalid JSON in ${filename}:`, err.message);
        res.status(500).json({ error: "Config file is not valid JSON" });
    }
};
