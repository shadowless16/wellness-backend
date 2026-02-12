import { NextResponse } from 'next/server';
import { RtcTokenBuilder, RtcRole } from 'agora-token';
import { ApiResponse } from '@/types';

/**
 * POST /api/video/token
 * Generates an Agora RTC token for secure video calls.
 */
export async function POST(request: Request) {
  try {
    const { channelName, userId, role } = await request.json();

    const appId = process.env.AGORA_APP_ID;
    const appCertificate = process.env.AGORA_APP_CERTIFICATE;

    if (!appId || !appCertificate) {
      console.warn('Agora credentials missing, returning mock token for development');
      return NextResponse.json<ApiResponse<any>>({
        success: true,
        data: {
          token: 'mock_token_' + Math.random().toString(36).substring(7),
          channelName,
          uid: userId || 0,
        }
      });
    }

    if (!channelName) {
      return NextResponse.json({ error: 'channelName is required' }, { status: 400 });
    }

    // Default expiration: 1 hour
    const expirationTimeInSeconds = 3600;
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

    const agoraRole = role === 'publisher' ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;
    const uid = userId || 0;

    const token = RtcTokenBuilder.buildTokenWithUid(
      appId,
      appCertificate,
      channelName,
      uid,
      agoraRole,
      privilegeExpiredTs,
      privilegeExpiredTs
    );

    return NextResponse.json<ApiResponse<any>>({
      success: true,
      data: {
        token,
        channelName,
        uid,
      }
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
