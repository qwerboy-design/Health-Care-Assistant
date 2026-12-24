import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySession } from '@/lib/auth/session';
import { errorResponse, Errors } from '@/lib/errors';
import { getCustomerSettings, updateCustomerSettings } from '@/lib/supabase/customer-settings';

// 此路由使用 cookies() 進行身份驗證，必須動態渲染
export const dynamic = 'force-dynamic';

/** 由 httpOnly session cookie 取得用戶 ID；session 已登出或過期時回傳 null */
async function getSessionCustomerId(): Promise<string | null> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get('session')?.value;
  if (!sessionToken) return null;

  const session = await verifySession(sessionToken);
  return session?.customerId || null;
}

/**
 * GET /api/customer-settings
 * 取得當前用戶的 UI 設定
 */
export async function GET(_request: NextRequest) {
  try {
    const customerId = await getSessionCustomerId();
    if (!customerId) {
      return errorResponse(Errors.UNAUTHORIZED.message, 401);
    }

    // 取得客戶設定
    const settings = await getCustomerSettings(customerId);

    return NextResponse.json({
      success: true,
      data: { settings },
    });
  } catch (error) {
    console.error('取得客戶設定錯誤:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '取得設定失敗',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/customer-settings
 * 更新當前用戶的 UI 設定
 */
export async function POST(request: NextRequest) {
  try {
    const customerId = await getSessionCustomerId();
    if (!customerId) {
      return errorResponse(Errors.UNAUTHORIZED.message, 401);
    }

    // 解析請求 body
    const body = await request.json();
    const { settings } = body;

    if (!settings || typeof settings !== 'object') {
      return NextResponse.json(
        { success: false, error: '無效的設定資料' },
        { status: 400 }
      );
    }

    // 只允許更新特定欄位
    const allowedFields = ['show_function_selector', 'show_workload_selector', 'show_screenshot'];
    const updateData: any = {};
    
    for (const field of allowedFields) {
      if (field in settings && typeof settings[field] === 'boolean') {
        updateData[field] = settings[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: '沒有有效的設定資料' },
        { status: 400 }
      );
    }

    // 更新設定
    await updateCustomerSettings(customerId, updateData);

    // 取得更新後的設定
    const updatedSettings = await getCustomerSettings(customerId);

    return NextResponse.json({
      success: true,
      data: { settings: updatedSettings },
      message: '設定已更新',
    });
  } catch (error) {
    console.error('更新客戶設定錯誤:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '更新設定失敗',
      },
      { status: 500 }
    );
  }
}
