// lib/security.js - Security utilities for input sanitization and validation
import validator from 'validator';

// We used to call DOMPurify here with ALLOWED_TAGS: [] — i.e. "strip everything,
// keep the text". That pulled in isomorphic-dompurify -> jsdom -> html-encoding-sniffer
// -> @exodus/bytes, which is ESM-only and blows up under Vercel's CommonJS
// serverless bundle (ERR_REQUIRE_ESM). A full DOM parser was never needed for
// plain-text stripping, so the work is done inline below.

// Elements whose *contents* are discarded along with the tags, matching how a
// browser parser (and therefore DOMPurify) treats them.
const RAW_TEXT_ELEMENTS = 'script|style|iframe|noscript|template|title|textarea|xmp';
const RAW_TEXT_BLOCK = new RegExp(`<(${RAW_TEXT_ELEMENTS})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, 'gi');
const RAW_TEXT_UNCLOSED = new RegExp(`<(${RAW_TEXT_ELEMENTS})\\b[\\s\\S]*$`, 'i');

const COMMENT = /<!--[\s\S]*?-->/g;
const DECLARATION = /<![\s\S]*?>/g;
const PROCESSING_INSTRUCTION = /<\?[\s\S]*?\?>/g;

// A tag is `<`, an optional `/`, then a letter — `5 < 6` is left alone, exactly
// as an HTML parser would leave it.
const TAG = /<\/?[a-zA-Z][^>]*>/g;
const TRAILING_PARTIAL_TAG = /<\/?[a-zA-Z][^>]*$/;

const NAMED_ENTITIES = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
    copy: '\u00a9', reg: '\u00ae', trade: '\u2122', deg: '\u00b0',
    hellip: '\u2026', mdash: '\u2014', ndash: '\u2013', middot: '\u00b7',
    lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d',
    eacute: '\u00e9', egrave: '\u00e8', agrave: '\u00e0', ccedil: '\u00e7',
    uuml: '\u00fc', ouml: '\u00f6', auml: '\u00e4', ntilde: '\u00f1',
    euro: '\u20ac', pound: '\u00a3', yen: '\u00a5', cent: '\u00a2',
    times: '\u00d7', divide: '\u00f7', frac12: '\u00bd', frac14: '\u00bc',
};

const ENTITY = /&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g;

// Re-encode text the way an HTML serializer would, so the return value stays safe
// to drop into an HTML context and matches what DOMPurify used to hand back.
const encodeText = (value) =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\u00a0/g, '&nbsp;');

const decodeEntity = (body) => {
    if (body[0] === '#') {
        const codePoint = body[1] === 'x' || body[1] === 'X'
            ? parseInt(body.slice(2), 16)
            : parseInt(body.slice(1), 10);
        if (!Number.isFinite(codePoint) || codePoint <= 0 || codePoint > 0x10ffff) return '';
        try {
            return String.fromCodePoint(codePoint);
        } catch {
            return '';
        }
    }
    const exact = NAMED_ENTITIES[body];
    if (exact !== undefined) return exact;
    return NAMED_ENTITIES[body.toLowerCase()];
};

// Decode and re-encode in one pass. Entities we don't have a mapping for are
// passed through untouched rather than double-escaped into `&amp;eacute;` — an
// undecoded `&foo;` is inert either way, so this is a cosmetic win, not a hole.
const normalizeText = (value) => {
    let out = '';
    let cursor = 0;
    let match;
    ENTITY.lastIndex = 0;
    while ((match = ENTITY.exec(value)) !== null) {
        out += encodeText(value.slice(cursor, match.index));
        const decoded = decodeEntity(match[1]);
        out += decoded === undefined ? match[0] : encodeText(decoded);
        cursor = ENTITY.lastIndex;
    }
    return out + encodeText(value.slice(cursor));
};

/**
 * Strip every tag and attribute from untrusted input, leaving safe escaped text.
 * @param {string} dirty - Untrusted HTML string
 * @returns {string} - Sanitized text, HTML-escaped
 */
export const sanitizeHTML = (dirty) => {
    if (!dirty || typeof dirty !== 'string') return '';

    // Entities are decoded once (as a parser would) and then re-encoded, so any
    // `<` that survives is neutralised rather than trusted.
    return normalizeText(stripMarkup(dirty));
};

/**
 * Strip every tag from untrusted input and return PLAIN text — entities decoded,
 * nothing re-encoded. Use this for fields that are only ever rendered through
 * React / JSON-LD / XML escaping (product name and description): storing the
 * escaped form from sanitizeHTML there makes "&" show up as "&amp;" on the page.
 * Decoded output is stripped again, so `&lt;b&gt;` can never become a real tag.
 * @param {string} dirty - Untrusted HTML string
 * @returns {string} - Plain text with no markup
 */
export const sanitizeText = (dirty) => {
    if (!dirty || typeof dirty !== 'string') return '';

    const decoded = stripMarkup(dirty).replace(ENTITY, (entity, body) => {
        const value = decodeEntity(body);
        return value === undefined ? entity : value;
    });
    return stripMarkup(decoded);
};

// The tag regexes cost time proportional to the square of the input length on
// hostile input such as '<a<a<a…' (a 1 MB request body could block the server
// for minutes). No field on this site is anywhere near this long, so longer
// input is cut before any regex runs, which bounds the worst case to well
// under a second.
export const MAX_SANITIZE_LENGTH = 20000;

function stripMarkup(dirty) {
    let text = String(dirty).slice(0, MAX_SANITIZE_LENGTH)
        .replace(COMMENT, '')
        .replace(PROCESSING_INSTRUCTION, '')
        .replace(RAW_TEXT_BLOCK, '')
        .replace(RAW_TEXT_UNCLOSED, '')
        .replace(DECLARATION, '');

    // Repeat until stable so nested leftovers like `<scr<script>ipt>` cannot
    // reassemble into a tag after a single pass.
    let previous;
    do {
        previous = text;
        text = text.replace(TAG, '');
    } while (text !== previous);

    return text.replace(TRAILING_PARTIAL_TAG, '');
}

/**
 * Escape special characters to prevent injection
 * @param {string} input - User input
 * @returns {string} - Escaped string
 */
export const escapeInput = (input) => {
    if (!input || typeof input !== 'string') return '';
    return validator.escape(input);
};

/**
 * Validate email format
 * @param {string} email - Email address
 * @returns {boolean} - True if valid
 */
export const isValidEmail = (email) => {
    if (!email) return false;
    return validator.isEmail(email);
};

/**
 * Validate URL format
 * @param {string} url - URL string
 * @returns {boolean} - True if valid
 */
export const isValidURL = (url) => {
    if (!url) return false;
    return validator.isURL(url, {
        protocols: ['http', 'https'],
        require_protocol: true,
    });
};

/**
 * Validate MongoDB ObjectId format
 * @param {string} id - MongoDB ID
 * @returns {boolean} - True if valid
 */
export const isValidMongoId = (id) => {
    if (!id) return false;
    return validator.isMongoId(id);
};

/**
 * Sanitize and validate product data
 * @param {object} data - Product data from form
 * @returns {object} - { valid: boolean, data: object, errors: array }
 */
export const validateProductData = (data) => {
    const errors = [];
    const sanitized = {};

    // Validate category
    if (!data.category || data.category.trim().length === 0) {
        errors.push('Category is required');
    } else {
        sanitized.category = sanitizeHTML(data.category.trim());
        if (sanitized.category.length > 50) {
            errors.push('Category cannot exceed 50 characters');
        }
    }

    // Validate name
    if (!data.name || data.name.trim().length === 0) {
        errors.push('Product name is required');
    } else {
        sanitized.name = sanitizeHTML(data.name.trim());
        if (sanitized.name.length > 100) {
            errors.push('Name cannot exceed 100 characters');
        }
    }

    // Validate description
    if (!data.description || data.description.trim().length === 0) {
        errors.push('Description is required');
    } else {
        sanitized.description = sanitizeHTML(data.description.trim());
        if (sanitized.description.length > 500) {
            errors.push('Description cannot exceed 500 characters');
        }
    }

    // Validate price
    if (!data.price || data.price.trim().length === 0) {
        errors.push('Price is required');
    } else {
        const priceStr = data.price.replace(/[^0-9.]/g, '');
        if (!validator.isFloat(priceStr, { min: 0 })) {
            errors.push('Invalid price format');
        } else {
            sanitized.price = data.price.trim();
        }
    }

    // Validate stock
    if (data.stock !== undefined) {
        const stock = parseInt(data.stock);
        if (isNaN(stock) || stock < 0) {
            errors.push('Stock must be a non-negative number');
        } else {
            sanitized.stock = stock;
        }
    }

    // Validate featured (boolean)
    if (data.featured !== undefined) {
        sanitized.featured = data.featured === 'true' || data.featured === true;
    }

    return {
        valid: errors.length === 0,
        data: sanitized,
        errors,
    };
};

/**
 * Validate banner data
 * @param {object} data - Banner data
 * @returns {object} - { valid: boolean, data: object, errors: array }
 */
export const validateBannerData = (data) => {
    const errors = [];
    const sanitized = {};

    if (data.text !== undefined) {
        if (typeof data.text !== 'string') {
            errors.push('Banner text must be a string');
        } else {
            sanitized.text = sanitizeHTML(data.text.trim());
            if (sanitized.text.length > 500) {
                errors.push('Banner text cannot exceed 500 characters');
            }
        }
    }

    if (data.active !== undefined) {
        sanitized.active = data.active === true || data.active === 'true';
    }

    return {
        valid: errors.length === 0,
        data: sanitized,
        errors,
    };
};

/**
 * File upload validation — MIME type check only (content-agnostic).
 * ⚠️  MIME can be spoofed by the client. Always pair with validateMagicBytes().
 * @param {object} file - Uploaded file
 * @returns {object} - { valid: boolean, error: string }
 */
export const validateImageUpload = (file) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    const maxSize = 3.5 * 1024 * 1024; // keep the whole multipart request below Vercel's 4.5MB limit

    if (!file) {
        return { valid: false, error: 'No file provided' };
    }

    if (!allowedTypes.includes(file.mimetype || file.type)) {
        return {
            valid: false,
            error: 'Invalid file type. Only JPEG, PNG, WebP, and GIF allowed',
        };
    }

    if (file.size > maxSize) {
        return {
            valid: false,
            error: 'File too large. Maximum size is 3.5MB',
        };
    }

    return { valid: true };
};

/**
 * L-2: Magic bytes validation — reads the first bytes of a file buffer and
 * verifies they match a known image format signature.
 * This prevents attackers from renaming arbitrary files (PHP, HTML, scripts)
 * to `.jpg` and bypassing the MIME-type check.
 *
 * @param {Buffer} buffer - First N bytes of the uploaded file (minimum 12 bytes)
 * @returns {object} - { valid: boolean, error?: string, mimeType?: string }
 */
export const validateMagicBytes = (buffer) => {
    if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
        return { valid: false, error: 'Cannot read file signature' };
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return { valid: true, mimeType: 'image/jpeg' };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
        buffer.length >= 8 &&
        buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
    ) {
        return { valid: true, mimeType: 'image/png' };
    }

    // GIF: 47 49 46 38 (GIF8)
    if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
        return { valid: true, mimeType: 'image/gif' };
    }

    // WebP: 52 49 46 46 ?? ?? ?? ?? 57 45 42 50
    if (
        buffer.length >= 12 &&
        buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
        buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
    ) {
        return { valid: true, mimeType: 'image/webp' };
    }

    return {
        valid: false,
        error: 'File content does not match a supported image format (JPEG, PNG, GIF, WebP)',
    };
};