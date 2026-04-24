// Shared Jest setup. Ensures deterministic env for every spec.
process.env.NODE_ENV = 'test';
process.env.AGENTTRACE_USE_MOCK_LLM = '1';
process.env.AGENTTRACE_LOG_LEVEL = 'error';

// Increase EventEmitter default max to avoid noisy warnings when mongo memory
// server sets up listeners.
import { EventEmitter } from 'events';
EventEmitter.defaultMaxListeners = 50;

jest.setTimeout(60_000);
