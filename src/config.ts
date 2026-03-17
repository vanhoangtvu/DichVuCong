import dotenv from 'dotenv';
dotenv.config();

export const config = {
    zalo: {
        accessToken: process.env.ZALO_ACCESS_TOKEN || '',
        refreshToken: process.env.ZALO_REFRESH_TOKEN || '',
        secretKey: process.env.ZALO_SECRET_KEY || '',
        appId: process.env.ZALO_APP_ID || '',
        oaSecretKey: process.env.ZALO_OA_SECRET_KEY || '',
        enforceMac: process.env.ZALO_ENFORCE_MAC === 'true',
    },
    server: {
        port: parseInt(process.env.PORT || '3000', 10),
    },
    groq: {
        apiKey: process.env.GROQ_API_KEY || '',
        model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    },
};
