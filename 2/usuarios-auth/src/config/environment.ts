function required(config: Record<string, unknown>, key: string): string {
  const value = config[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Falta la variable de entorno ${key}.`);
  }
  return value.trim();
}

function optional(
  config: Record<string, unknown>,
  key: string,
): string | undefined {
  return config[key] === undefined || config[key] === ''
    ? undefined
    : required(config, key);
}

function integerInRange(
  value: unknown,
  key: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
): number {
  const parsed = Number(value ?? defaultValue);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${key} debe ser un entero entre ${minimum} y ${maximum}.`);
  }
  return parsed;
}

function booleanValue(
  value: unknown,
  key: string,
  defaultValue: boolean,
): boolean {
  const candidate = value ?? defaultValue;
  if (typeof candidate === 'boolean') return candidate;
  if (typeof candidate !== 'string') {
    throw new Error(`${key} debe ser true o false.`);
  }
  const normalized = candidate.toLowerCase();
  if (!['true', 'false'].includes(normalized)) {
    throw new Error(`${key} debe ser true o false.`);
  }
  return normalized === 'true';
}

function httpUrl(config: Record<string, unknown>, key: string): string {
  const value = required(config, key);
  const protocol = new URL(value).protocol;
  if (!['http:', 'https:'].includes(protocol)) {
    throw new Error(`${key} debe ser una URL HTTP o HTTPS.`);
  }
  return value;
}

export function validateEnvironment(config: Record<string, unknown>) {
  const databaseUrl = required(config, 'DATABASE_URL');
  if (!['postgres:', 'postgresql:'].includes(new URL(databaseUrl).protocol)) {
    throw new Error('DATABASE_URL debe apuntar a PostgreSQL.');
  }
  const port = integerInRange(config.PORT, 'PORT', 3000, 1, 65535);
  const jwtSecret = required(config, 'JWT_SECRET');
  if (Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_SECRET debe contener al menos 32 bytes.');
  }
  const internalServiceApiKey = required(config, 'INTERNAL_SERVICE_API_KEY');
  if (Buffer.byteLength(internalServiceApiKey, 'utf8') < 32) {
    throw new Error(
      'INTERNAL_SERVICE_API_KEY debe contener al menos 32 bytes.',
    );
  }
  const integracionSecret =
    config.INTEGRACION_SECRET === undefined
      ? undefined
      : required(config, 'INTEGRACION_SECRET');
  if (
    integracionSecret !== undefined &&
    Buffer.byteLength(integracionSecret, 'utf8') < 32
  ) {
    throw new Error('INTEGRACION_SECRET debe contener al menos 32 bytes.');
  }
  const jwtAccessTtlSeconds = integerInRange(
    config.JWT_ACCESS_TTL_SECONDS,
    'JWT_ACCESS_TTL_SECONDS',
    1800,
    60,
    86400,
  );
  const jwtIdleTimeoutSeconds = integerInRange(
    config.JWT_IDLE_TIMEOUT_SECONDS,
    'JWT_IDLE_TIMEOUT_SECONDS',
    1800,
    60,
    86400,
  );
  const smtpDisabled = booleanValue(
    config.SMTP_DISABLED,
    'SMTP_DISABLED',
    false,
  );
  if (config.NODE_ENV === 'production' && smtpDisabled) {
    throw new Error('SMTP_DISABLED debe ser false en producción.');
  }
  const smtpHost = smtpDisabled ? undefined : required(config, 'SMTP_HOST');
  const smtpPort = smtpDisabled
    ? undefined
    : integerInRange(config.SMTP_PORT, 'SMTP_PORT', 587, 1, 65535);
  const smtpSecure = smtpDisabled
    ? undefined
    : booleanValue(config.SMTP_SECURE, 'SMTP_SECURE', false);
  const smtpUser = smtpDisabled ? undefined : optional(config, 'SMTP_USER');
  const smtpPassword = smtpDisabled
    ? undefined
    : optional(config, 'SMTP_PASSWORD');
  const smtpFrom = smtpDisabled ? undefined : required(config, 'SMTP_FROM');
  if (Boolean(smtpUser) !== Boolean(smtpPassword)) {
    throw new Error('SMTP_USER y SMTP_PASSWORD deben configurarse juntos.');
  }
  const emailVerificationUrl = httpUrl(config, 'EMAIL_VERIFICATION_URL');
  const emailVerificationSecret = required(config, 'EMAIL_VERIFICATION_SECRET');
  if (Buffer.byteLength(emailVerificationSecret, 'utf8') < 32) {
    throw new Error(
      'EMAIL_VERIFICATION_SECRET debe contener al menos 32 bytes.',
    );
  }
  const emailVerificationTtlMinutes = integerInRange(
    config.EMAIL_VERIFICATION_TTL_MINUTES,
    'EMAIL_VERIFICATION_TTL_MINUTES',
    30,
    5,
    1440,
  );
  const passwordResetTtlMinutes = integerInRange(
    config.PASSWORD_RESET_TTL_MINUTES,
    'PASSWORD_RESET_TTL_MINUTES',
    15,
    5,
    60,
  );
  return {
    ...config,
    DATABASE_URL: databaseUrl,
    PORT: port,
    JWT_SECRET: jwtSecret,
    INTERNAL_SERVICE_API_KEY: internalServiceApiKey,
    INTEGRACION_SECRET: integracionSecret,
    JWT_ACCESS_TTL_SECONDS: jwtAccessTtlSeconds,
    JWT_IDLE_TIMEOUT_SECONDS: jwtIdleTimeoutSeconds,
    SMTP_DISABLED: smtpDisabled,
    SMTP_HOST: smtpHost,
    SMTP_PORT: smtpPort,
    SMTP_SECURE: smtpSecure,
    SMTP_USER: smtpUser,
    SMTP_PASSWORD: smtpPassword,
    SMTP_FROM: smtpFrom,
    EMAIL_VERIFICATION_URL: emailVerificationUrl,
    EMAIL_VERIFICATION_SECRET: emailVerificationSecret,
    EMAIL_VERIFICATION_TTL_MINUTES: emailVerificationTtlMinutes,
    PASSWORD_RESET_TTL_MINUTES: passwordResetTtlMinutes,
  };
}
