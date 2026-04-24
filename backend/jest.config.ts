import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  moduleFileExtensions: ['ts', 'js', 'json'],
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  testTimeout: 60000,
  setupFilesAfterEnv: ['<rootDir>/test/jest-setup.ts'],
  // mongodb-memory-server can be slow to download; we allow serial execution to avoid port races.
  maxWorkers: 1,
  verbose: true,
};

export default config;
