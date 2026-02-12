import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { uploadFile, generateCertificationPath } from '@/lib/supabase/storage';
import { ApiResponse } from '@/types';

interface UploadResponse {
  fileUrl: string;
  fileName: string;
  filePath: string;
}

/**
 * POST /api/coach/upload-certification
 * Upload certification documents for coach verification
 * Files are stored in 'certifications' bucket
 */
export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const userId = formData.get('userId') as string;
    const file = formData.get('file') as File;

    if (!userId || !file) {
      return NextResponse.json({ 
        success: false, 
        error: 'Missing userId or file' 
      }, { status: 400 });
    }

    // Validate file type (images and PDFs only)
    const allowedTypes = [
      'image/jpeg',
      'image/png', 
      'image/webp',
      'application/pdf'
    ];

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ 
        success: false, 
        error: 'Invalid file type. Only JPEG, PNG, WebP, and PDF files are allowed.' 
      }, { status: 400 });
    }

    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      return NextResponse.json({ 
        success: false, 
        error: 'File size too large. Maximum size is 5MB.' 
      }, { status: 400 });
    }

    // Verify user is a coach
    const { data: coachDetails, error: coachError } = await supabaseAdmin
      .from('coaches_details')
      .select('user_id')
      .eq('user_id', userId)
      .single();

    if (coachError) {
      return NextResponse.json({ 
        success: false, 
        error: 'Coach profile not found' 
      }, { status: 404 });
    }

    // Generate unique file path
    const filePath = generateCertificationPath(userId, file.name);

    // Convert file to buffer for upload
    const fileBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(fileBuffer);

    // Upload to Supabase Storage
    const uploadResult = await uploadFile(
      'certifications',
      filePath,
      buffer,
      {
        contentType: file.type,
        cacheControl: '3600'
      }
    );

    if (!uploadResult.success) {
      return NextResponse.json({ 
        success: false, 
        error: uploadResult.error 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<UploadResponse>>({
      success: true,
      data: {
        fileUrl: uploadResult.publicUrl!,
        fileName: file.name,
        filePath: uploadResult.path!
      }
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}