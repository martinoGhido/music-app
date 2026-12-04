const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Variabile d'ambiente mancante: ${name}`);
  return value;
};

export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  uploadDir: process.env.UPLOAD_DIR ?? '/data/uploads',
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? 50),
  secureCookies: process.env.SECURE_COOKIES === 'true',
};
