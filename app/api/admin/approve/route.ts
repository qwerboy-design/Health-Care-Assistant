import { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { findCustomerById, setInitialPassword } from '@/lib/supabase/customers';
import { errorResponse, successResponse, Errors, getSafeErrorDetails } from '@/lib/errors';
import { hashPassword } from '@/lib/auth/password';
import { isDeliverableEmail } from '@/lib/auth/placeholder-email';
import { sendDefaultPasswordEmail } from '@/lib/email/resend';

// 生成隨機密碼
function generateRandomPassword(length = 10) {
  const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  let retVal = "";
  for (let i = 0, n = charset.length; i < length; ++i) {
    retVal += charset.charAt(Math.floor(Math.random() * n));
  }
  return retVal;
}

export async function POST(request: NextRequest) {
  try {
    // 驗證管理員權限
    const adminCheck = await requireAdmin(request);
    if (adminCheck instanceof Response) {
      return adminCheck;
    }

    // 解析請求
    const body = await request.json();
    const { id: targetCustomerId } = body;

    if (!targetCustomerId) {
      return errorResponse('缺少必要參數: id', 400);
    }

    // 取得用戶資訊
    const customer = await findCustomerById(targetCustomerId);
    if (!customer) {
      return errorResponse('找不到該用戶', 404);
    }

    // 生成預設密碼
    const defaultPassword = generateRandomPassword();
    const hashedPassword = await hashPassword(defaultPassword);

    // 更新審核狀態並設定初始密碼
    await setInitialPassword(targetCustomerId, hashedPassword);

    // 只有真的能收信的 Email 才寄送；未填 Email 的註冊者只有站內登入帳號
    let emailSent = false;
    if (isDeliverableEmail(customer.email)) {
      try {
        await sendDefaultPasswordEmail({
          to: customer.email,
          name: customer.name,
          password: defaultPassword,
        });
        emailSent = true;
      } catch (emailError) {
        console.error('發送審核通過郵件失敗:', getSafeErrorDetails(emailError));
      }
    }

    if (emailSent) {
      return successResponse(
        { customerId: targetCustomerId, emailSent },
        '帳號已通過審核，預設密碼已發送至用戶 Email'
      );
    }

    // 使用者收不到信時，把臨時密碼交給管理員轉達（僅此一次）
    return successResponse(
      { customerId: targetCustomerId, emailSent, temporaryPassword: defaultPassword },
      '帳號已通過審核，但無法以 Email 寄送密碼，請手動告知用戶臨時密碼'
    );
  } catch (error) {
    console.error('審核通過錯誤:', error);
    return errorResponse(Errors.INTERNAL_ERROR.message, 500);
  }
}
