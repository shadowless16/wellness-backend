import { supabaseAdmin } from './admin';

/**
 * Upload file to Supabase Storage
 * @param bucket - Storage bucket name
 * @param filePath - Path where file will be stored
 * @param file - File to upload
 * @returns Upload result with public URL
 */
export async function uploadFile(
  bucket: string,
  filePath: string,
  file: File | Buffer,
  options?: {
    contentType?: string;
    cacheControl?: string;
  }
) {
  try {
    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .upload(filePath, file, {
        contentType: options?.contentType,
        cacheControl: options?.cacheControl || '3600',
        upsert: false
      });

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    // Get public URL
    const { data: urlData } = supabaseAdmin.storage
      .from(bucket)
      .getPublicUrl(filePath);

    return {
      success: true,
      path: data.path,
      publicUrl: urlData.publicUrl
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Upload failed'
    };
  }
}

/**
 * Delete file from Supabase Storage
 * @param bucket - Storage bucket name
 * @param filePath - Path of file to delete
 */
export async function deleteFile(bucket: string, filePath: string) {
  try {
    const { error } = await supabaseAdmin.storage
      .from(bucket)
      .remove([filePath]);

    if (error) {
      throw new Error(`Delete failed: ${error.message}`);
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Delete failed'
    };
  }
}

/**
 * Get signed URL for private file access
 * @param bucket - Storage bucket name
 * @param filePath - Path of file
 * @param expiresIn - Expiration time in seconds (default: 3600)
 */
export async function getSignedUrl(
  bucket: string,
  filePath: string,
  expiresIn: number = 3600
) {
  try {
    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(filePath, expiresIn);

    if (error) {
      throw new Error(`Failed to create signed URL: ${error.message}`);
    }

    return {
      success: true,
      signedUrl: data.signedUrl
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create signed URL'
    };
  }
}

/**
 * Generate unique file path for coach certification documents
 * @param userId - Coach user ID
 * @param fileName - Original file name
 * @returns Unique file path
 */
export function generateCertificationPath(userId: string, fileName: string): string {
  const timestamp = Date.now();
  const extension = fileName.split('.').pop() || 'unknown';
  const nameWithoutExt = fileName.substring(0, fileName.lastIndexOf('.')) || fileName;
  return `certifications/${userId}/${timestamp}-${nameWithoutExt}.${extension}`;
}

/**
 * Generate unique file path for profile avatars
 * @param userId - User ID
 * @param fileName - Original file name
 * @returns Unique file path
 */
export function generateAvatarPath(userId: string, fileName: string): string {
  const timestamp = Date.now();
  const extension = fileName.split('.').pop();
  return `avatars/${userId}/${timestamp}.${extension}`;
}