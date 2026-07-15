export type DomainErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "ASSIGNMENT_NOT_FOUND"
  | "ASSIGNMENT_UNPUBLISHED"
  | "NOT_ENROLLED"
  | "DEADLINE_CLOSED"
  | "SUBMISSION_LOCKED"
  | "VALIDATION_ERROR"
  | "SUBMISSION_NOT_FOUND"
  | "INVALID_TRANSITION"
  | "SCORE_OUT_OF_RANGE"
  | "INTERNAL_ERROR";

export const DOMAIN_ERROR_MESSAGES: Record<DomainErrorCode, string> = {
  UNAUTHENTICATED: "Phiên đăng nhập không hợp lệ.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  ASSIGNMENT_NOT_FOUND: "Không tìm thấy bài tập.",
  ASSIGNMENT_UNPUBLISHED: "Bài tập chưa được mở cho học sinh.",
  NOT_ENROLLED: "Bạn chưa tham gia khóa học này.",
  DEADLINE_CLOSED: "Đã hết hạn nộp bài.",
  SUBMISSION_LOCKED:
    "Bài đã chấm; không thể sửa link. Liên hệ giáo viên nếu cần trả bài.",
  VALIDATION_ERROR: "Dữ liệu không hợp lệ.",
  SUBMISSION_NOT_FOUND: "Không tìm thấy bài nộp.",
  INVALID_TRANSITION: "Không thể chuyển trạng thái bài nộp.",
  SCORE_OUT_OF_RANGE: "Điểm nằm ngoài khoảng cho phép.",
  INTERNAL_ERROR: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại.",
};

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    code: DomainErrorCode,
    message?: string,
    fieldErrors?: Record<string, string>,
  ) {
    super(message ?? DOMAIN_ERROR_MESSAGES[code]);
    this.name = "DomainError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}
