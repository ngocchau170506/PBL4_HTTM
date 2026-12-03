import fs from 'fs/promises';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

const BUCKET_NAME = process.env.SUPABASE_VIDEO_BUCKET || 'violation-videos';

let supabaseClient = null;
let bucketReadyPromise = null;

function getSupabaseClient() {
	if (supabaseClient) return supabaseClient;
	const url = process.env.SUPABASE_URL;
	const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
	if (!url || !key || url.includes('YOUR_PROJECT')) {
		return null;
	}
	supabaseClient = createClient(url, key);
	return supabaseClient;
}

function inferVideoContentType(filename, fallbackMime) {
	const ext = path.extname(filename || '').toLowerCase();
	if (ext === '.mp4') return 'video/mp4';
	if (ext === '.webm') return 'video/webm';
	if (ext === '.mov') return 'video/quicktime';
	if (ext === '.avi') return 'video/x-msvideo';
	return fallbackMime || 'video/mp4';
}

async function ensurePublicBucket(sb) {
	if (bucketReadyPromise) return bucketReadyPromise;

	bucketReadyPromise = (async () => {
		const { data: buckets, error } = await sb.storage.listBuckets();
		if (error) {
			bucketReadyPromise = null;
			throw error;
		}
		const exists = (buckets || []).some((b) => b.name === BUCKET_NAME);
		if (!exists) {
			const { error: createErr } = await sb.storage.createBucket(BUCKET_NAME, {
				public: true,
			});
			if (createErr && !String(createErr.message || '').toLowerCase().includes('already exists')) {
				bucketReadyPromise = null;
				throw createErr;
			}
		}
		return true;
	})();

	return bucketReadyPromise;
}

/**
 * Upload a video file on disk to Supabase Storage and return its public HTTPS URL.
 * Returns null when Supabase is unconfigured or upload fails (so caller can fall back).
 */
export async function uploadVideoToSupabase(filePath, filename, mimeType) {
	const sb = getSupabaseClient();
	if (!sb) return null;

	try {
		await ensurePublicBucket(sb);
		const fileBuffer = await fs.readFile(filePath);
		const objectPath = `videos/${filename}`;
		const contentType = inferVideoContentType(filename, mimeType);

		const { error: uploadErr } = await sb.storage
			.from(BUCKET_NAME)
			.upload(objectPath, fileBuffer, {
				contentType,
				upsert: true,
			});

		if (uploadErr) {
			console.warn('⚠️ Supabase video upload failed, using local URL:', uploadErr.message);
			return null;
		}

		const { data } = sb.storage.from(BUCKET_NAME).getPublicUrl(objectPath);
		return data?.publicUrl || null;
	} catch (err) {
		console.warn('⚠️ Supabase Storage error, falling back to local URL:', err.message);
		return null;
	}
}
