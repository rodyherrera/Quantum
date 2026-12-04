import { optionalEnv, requiredEnv } from '@pollium/readable/app/config';

/*
 * Readable reads PORT, CORS_ORIGIN, DATABASE_URL, DATABASE_SCHEMA and LOG_* itself. Installs written
 * before it name the port SERVER_PORT and leave CORS_ORIGIN to the web's default address, so both keep
 * working.
 */
process.env.PORT ||= optionalEnv('SERVER_PORT') ?? '7080';
process.env.CORS_ORIGIN ||= 'http://localhost:5050';

const port = Number(process.env.PORT);
const smtpPort = Number(optionalEnv('SMTP_PORT') ?? 587);

export const config = {
    nodeEnv: optionalEnv('NODE_ENV') ?? 'development',
    domain: requiredEnv('DOMAIN'),
    clientHost: requiredEnv('CLIENT_HOST'),
    publicHost: optionalEnv('PUBLIC_HOST'),

    jwtSecret: requiredEnv('SECRET_KEY'),
    jwtExpirationDays: Number(optionalEnv('JWT_EXPIRATION_DAYS') ?? 7),
    encryptionKey: requiredEnv('ENCRYPTION_KEY'),
    registrationDisabled: optionalEnv('REGISTRATION_DISABLED') === 'true',
    /* Whether a stack may bind absolute paths of the host; off, since a bound / or docker.sock is the host itself. */
    stackHostBinds: optionalEnv('STACK_HOST_BINDS') === 'true',

    databaseSchema: optionalEnv('DATABASE_SCHEMA'),
    maxUploadBytes: Number(optionalEnv('MAX_UPLOAD_BYTES') ?? 10_485_760),

    github: {
        clientId: optionalEnv('GITHUB_CLIENT_ID'),
        clientSecret: optionalEnv('GITHUB_CLIENT_SECRET')
    },

    smtp: {
        host: optionalEnv('SMTP_HOST'),
        port: smtpPort,
        secure: optionalEnv('SMTP_SECURE') === 'true' || smtpPort === 465,
        user: optionalEnv('SMTP_AUTH_USER'),
        password: optionalEnv('SMTP_AUTH_PASSWORD'),
        from: optionalEnv('WEBMASTER_MAIL')
    },

    oauth: {
        callbackBaseUrl: optionalEnv('OAUTH_CALLBACK_BASE_URL') ?? `http://localhost:${port}`
    },

    docker: {
        apkStarterPackages: optionalEnv('DOCKER_APK_STARTER_PACKAGES') ?? 'git nodejs npm python3 py3-pip'
    }
} as const;
