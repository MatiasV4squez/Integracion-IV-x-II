export type PasswordResetErrorCode =
  | 'PASSWORD_RESET_DELIVERY_FAILED'
  | 'PASSWORD_RESET_CODE_INVALID'
  | 'PASSWORD_RESET_CODE_USED'
  | 'PASSWORD_RESET_CODE_EXPIRED'
  | 'PASSWORD_RESET_TOO_MANY_ATTEMPTS';

export class PasswordResetError extends Error {
  constructor(
    readonly code: PasswordResetErrorCode,
    message: string,
  ) {
    super(message);
  }
}
