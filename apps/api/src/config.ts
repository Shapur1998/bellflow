import path from 'node:path';

export interface AppConfig {
  nodeEnv: 'development' | 'production' | 'test';
  isProduction: boolean;
  host: string;
  port: number;
  dataDir: string;
  dbPath: string;
  appOrigin: string;
  trustProxyHops: number;
  householdUser: string;
  initialPassword: string;
  profileAName: string;
  profileBName: string;
  staticDir: string | null;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const rawEnv = process.env.NODE_ENV;
  const nodeEnv: AppConfig['nodeEnv'] =
    rawEnv === 'production' || rawEnv === 'test' ? rawEnv : 'development';
  const isProduction = nodeEnv === 'production';

  const dataDir = overrides.dataDir ?? process.env.DATA_DIR ?? path.resolve(process.cwd(), 'data');
  const dbPath = overrides.dbPath ?? path.join(dataDir, 'bellflow.db');
  const port = overrides.port ?? Number(process.env.PORT ?? 3000);
  const trustProxyHops = overrides.trustProxyHops ?? Number(process.env.TRUST_PROXY_HOPS ?? 1);

  return {
    nodeEnv,
    isProduction,
    host: overrides.host ?? process.env.HOST ?? '0.0.0.0',
    port: Number.isFinite(port) ? port : 3000,
    dataDir,
    dbPath,
    appOrigin:
      overrides.appOrigin ??
      process.env.APP_ORIGIN ??
      (isProduction ? 'https://bellflow.example.com' : 'http://localhost:5173'),
    trustProxyHops: Number.isFinite(trustProxyHops) ? trustProxyHops : 1,
    householdUser: overrides.householdUser ?? process.env.BELLFLOW_HOUSEHOLD_USER ?? 'haushalt',
    initialPassword:
      overrides.initialPassword ??
      process.env.BELLFLOW_INITIAL_PASSWORD ??
      'BellFlow-Start-2026!',
    profileAName: overrides.profileAName ?? process.env.BELLFLOW_PROFILE_A_NAME ?? 'Alex',
    profileBName: overrides.profileBName ?? process.env.BELLFLOW_PROFILE_B_NAME ?? 'Sam',
    staticDir:
      overrides.staticDir !== undefined
        ? overrides.staticDir
        : process.env.STATIC_DIR ?? path.resolve(process.cwd(), '../web/dist'),
  };
}
