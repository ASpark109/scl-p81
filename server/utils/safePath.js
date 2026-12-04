import path from "path";

// Letters, digits, underscore, dash, space and dot. No path separators.
const SAFE_NAME = /^[\p{L}\p{N}_\- .]+$/u;

/**
 * Returns true if `name` can be used as a single path segment
 * (a file or directory name) without escaping its parent directory.
 */
export const isSafeName = (name) =>
    typeof name === "string" &&
    name.length > 0 &&
    name.length <= 128 &&
    SAFE_NAME.test(name) &&
    !name.startsWith(".");

/**
 * Joins `segments` onto `baseDir` and returns the absolute path, or null if
 * any segment is not a safe name or the result would leave `baseDir`.
 */
export const resolveInside = (baseDir, ...segments) => {
    if (!segments.every(isSafeName))
        return null;

    const base = path.resolve(baseDir);
    const target = path.resolve(base, ...segments);

    if (target !== base && !target.startsWith(base + path.sep))
        return null;

    return target;
};
