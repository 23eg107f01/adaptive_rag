import { Client } from 'langsmith';
import { traceable } from 'langsmith/traceable';
import { getEnv } from '../config/env.js';

const tracingEnabled = String(getEnv('LANGSMITH_TRACING', '')).toLowerCase() === 'true';
const project = getEnv('LANGSMITH_PROJECT', '');
const apiKey = getEnv('LANGSMITH_API_KEY', '');
const apiUrl = getEnv('LANGSMITH_ENDPOINT', 'https://api.smith.langchain.com');
const workspaceId = getEnv('LANGSMITH_WORKSPACE_ID', '');

const client = tracingEnabled && apiKey
  ? new Client({
      apiKey,
      apiUrl,
      ...(workspaceId ? { workspaceId } : {}),
    })
  : null;

function withLangSmith(name, runType, fn) {
  if (!tracingEnabled || !client) {
    return fn;
  }

  return traceable(fn, {
    name,
    runType,
    client,
    tracingEnabled: true,
    ...(project ? { project_name: project } : {}),
  });
}

export { client as langSmithClient, tracingEnabled, withLangSmith };
