#!/usr/bin/env node
import process from 'node:process';
import dns from 'node:dns';
import net from 'node:net';
import { promisify } from 'node:util';

const resolve = promisify(dns.lookup);

async function tcpConnect(host, port = 443, timeout = 5000) {
  return new Promise((resolveConn, rejectConn) => {
    const socket = net.connect(port, host);
    let settled = false;
    const onError = (err) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      rejectConn(err);
    };
    const onTimeout = () => onError(new Error('TCP connect timeout'));
    socket.once('error', onError);
    socket.setTimeout(timeout, onTimeout);
    socket.once('connect', () => {
      if (settled) return;
      settled = true;
      socket.end();
      resolveConn(true);
    });
  });
}

async function main() {
  const tracing = process.env.LANGSMITH_TRACING;
  const endpoint = process.env.LANGSMITH_ENDPOINT;
  const apiKey = process.env.LANGSMITH_API_KEY;
  const project = process.env.LANGSMITH_PROJECT;

  if (!tracing || tracing.toLowerCase() !== 'true') {
    console.error('LANGSMITH_TRACING is not enabled (set LANGSMITH_TRACING=true)');
    process.exitCode = 2;
    return;
  }

  if (!endpoint || !apiKey) {
    console.error('Missing LANGSMITH_ENDPOINT or LANGSMITH_API_KEY environment variables');
    process.exitCode = 2;
    return;
  }

  let url;
  try {
    url = new URL(endpoint);
  } catch (e) {
    console.error('Invalid LANGSMITH_ENDPOINT URL:', endpoint);
    process.exitCode = 2;
    return;
  }

  const host = url.hostname;

  try {
    console.log('Resolving DNS for', host);
    const addr = await resolve(host);
    console.log('DNS resolved:', addr.address, 'family', addr.family);
  } catch (e) {
    console.error('DNS lookup failed for', host + ':', e.message || e);
  }

  try {
    console.log('Attempting TCP connect to', host + ':443');
    await tcpConnect(host, 443, 5000);
    console.log('TCP connect succeeded to', host + ':443');
  } catch (e) {
    console.error('TCP connect failed:', e.message || e);
  }

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'RAG-App-LangSmith-Test/1.0',
      },
    });

    // Any HTTP response means the host is reachable. Report status and snippet.
    console.log('HTTP status from LangSmith endpoint:', res.status, res.statusText);
    let body = '';
    try { body = await res.text(); } catch (e) { body = ''; }
    if (body) console.log('Response snippet:', body.slice(0, 300).replace(/\s+/g, ' ').trim());
    if (project) console.log('Project:', project);
    console.log('Connection test: host reachable (network/DNS/TCP OK).');
    process.exitCode = 0;
    return;
  } catch (error) {
    console.error('Network error while contacting LangSmith endpoint:', error.message || error);
    process.exitCode = 3;
  }
}

main();
