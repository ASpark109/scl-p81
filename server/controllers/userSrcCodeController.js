import fs from "fs";
import path from "path";

import { fileURLToPath } from "url";

import { resolveInside } from "../utils/safePath.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAVE_DIR = path.join(__dirname, "../saved");
const SUBMIT_DIR = path.join(__dirname, "../submitted");

const sortNames = (names) =>
    names.sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));

export const saveCodeFileWithName = async (req, res) => {
    const { project, code, filename } = req.body ?? {};

    if (!project || typeof code !== "string" || !filename) {
        return res.status(400).json({ error: "Project, code or filename not provided" });
    }

    const filePath = resolveInside(SAVE_DIR, project, filename);
    if (!filePath) {
        return res.status(400).json({ error: "Invalid project or filename" });
    }

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: "File does not exist, cannot overwrite" });
    }

    try {
        await fs.promises.writeFile(filePath, code, "utf-8");
        res.json({ message: "File saved successfully!" });
    } catch (err) {
        console.error("Error saving file:", err);
        res.status(500).json({ error: "Failed to save file" });
    }
};

export const submitCodeFileWithName = async (req, res) => {
    const { project, filename } = req.body ?? {};

    if (!project || !filename) {
        return res.status(400).json({ error: "Project or filename not provided" });
    }

    const sourcePath = resolveInside(SAVE_DIR, project, filename);
    const targetDir = resolveInside(SUBMIT_DIR, project);
    if (!sourcePath || !targetDir) {
        return res.status(400).json({ error: "Invalid project or filename" });
    }

    if (!fs.existsSync(sourcePath)) {
        return res.status(404).json({ error: "Source file does not exist" });
    }

    try {
        await fs.promises.mkdir(targetDir, { recursive: true });
        await fs.promises.copyFile(sourcePath, path.join(targetDir, path.basename(sourcePath)));
        res.json({ message: "File submitted successfully!" });
    } catch (err) {
        console.error("Error submitting file:", err);
        res.status(500).json({ error: "Failed to submit file" });
    }
};

export const createNewFile = (req, res) => {
    res.status(501).json({ error: "Not implemented" });
};

export const getListOfFileNames = async (req, res) => {
    const { project } = req.query;

    const dirPath = resolveInside(SAVE_DIR, project);
    if (!dirPath) {
        return res.status(400).json({ error: "Invalid project" });
    }

    try {
        const files = await fs.promises.readdir(dirPath);
        res.json({ files: sortNames(files.map(file => path.parse(file).name)) });
    } catch (err) {
        res.status(err.code === "ENOENT" ? 404 : 500).json({ error: "Failed to get list of filenames" });
    }
};

export const getCodeFileWithName = async (req, res) => {
    const { filename, project, fileStatus } = req.query;

    let filePath;

    switch (fileStatus) {
        case "saved":
            filePath = resolveInside(SAVE_DIR, project, filename);
            break;
        case "submitted":
            // Submissions are stored per project; older ones lie directly in SUBMIT_DIR.
            filePath = project ? resolveInside(SUBMIT_DIR, project, filename)
                               : resolveInside(SUBMIT_DIR, filename);
            break;
        default:
            return res.status(400).json({ error: "Invalid fileStatus" });
    }

    if (!filePath) {
        return res.status(400).json({ error: "Invalid project or filename" });
    }

    try {
        const code = await fs.promises.readFile(filePath, "utf-8");
        res.json({ code });
    } catch (err) {
        if (err.code === "ENOENT")
            return res.status(404).json({ error: "File cannot be found or does not exist" });

        console.error("Error reading file:", err);
        res.status(500).json({ error: "Failed to read file" });
    }
};
