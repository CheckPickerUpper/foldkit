import { Array, Clock, ConfigProvider, Console, Data, Duration, Effect, Exit, Fiber, HashMap, Layer, Match, Number, Option, Order, Predicate, Queue, Ref, Schedule, Schema, Stream, pipe, } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { Event as DevToolsEvent, EventFrame, RELAY_RECORD_VERSION, RequestFrame, Response, ResponseFrame, } from 'foldkit/devtools-protocol';
import { DiscardModelMessage, PreserveModelMessage, RequestModelMessage, RestoreModelMessage, } from 'foldkit/model-preservation';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer as createHttpServer, } from 'node:http';
import { WebSocketServer } from 'ws';
import * as NodeChildProcessSpawner from '@effect/platform-node/NodeChildProcessSpawner';
import * as NodeCrypto from '@effect/platform-node/NodeCrypto';
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem';
import * as NodePath from '@effect/platform-node/NodePath';
import { foldkitBuild } from './build.js';
import { foldkitBuildToken } from './buildToken.js';
import { devToolsOverlayPlugin } from './devToolsOverlay.js';
import { crawlFoldkitPackages } from './foldkitPackages.js';
import { publishRelayRecord, retireRelayRecord } from './relayRegistry.js';
import { relayRegistryTrust } from './relayRegistryTrust.js';
import { foldkitSsr } from './ssr.js';
import { foldkitViewIdentity } from './viewIdentity.js';
export { brandDistDirectory } from './brandDist.js';
export { FOLDKIT_FETCH_MODULE_ID, FoldkitBuildManifest, FoldkitBuildMetadata, foldkitBuild, } from './build.js';
export { foldkitSsr } from './ssr.js';
export { foldkitViewIdentity, transformViewIdentity, } from './viewIdentity.js';
// NOTE: Vite does not scan imports through `foldkit` because the plugin
// excludes the package from optimization in every environment. A consumer can
// import only Effect subpaths while Foldkit's compiled distribution imports the
// bare barrel, so include both the barrel and every top-level namespace Foldkit
// imports. This keeps them in one optimized dependency graph. Over-inclusion is
// harmless; under-inclusion is the bug. `scripts/check-effect-prebundle.ts`
// keeps the entries in sync with Foldkit's source and runs in `pnpm check`.
const FORCE_INCLUDED_EFFECT_ENTRIES = [
    'effect',
    'effect/Array',
    'effect/BigDecimal',
    'effect/Boolean',
    'effect/Cause',
    'effect/Chunk',
    'effect/Clock',
    'effect/Context',
    'effect/Data',
    'effect/DateTime',
    'effect/Duration',
    'effect/Effect',
    'effect/Equal',
    'effect/Equivalence',
    'effect/Exit',
    'effect/Fiber',
    'effect/Function',
    'effect/Hash',
    'effect/HashMap',
    'effect/HashSet',
    'effect/Layer',
    'effect/Logger',
    'effect/Match',
    'effect/MutableRef',
    'effect/Number',
    'effect/Option',
    'effect/Order',
    'effect/Predicate',
    'effect/PubSub',
    'effect/Queue',
    'effect/Record',
    'effect/Redacted',
    'effect/Ref',
    'effect/Result',
    'effect/Runtime',
    'effect/Scheduler',
    'effect/Schema',
    'effect/SchemaAST',
    'effect/SchemaIssue',
    'effect/SchemaTransformation',
    'effect/Scope',
    'effect/Stream',
    'effect/String',
    'effect/Struct',
    'effect/SubscriptionRef',
    'effect/Types',
];
// NOTE: Adding includes to an environment whose optimizer is otherwise disabled
// turns on Vite's explicit optimizer, which would pre-bundle Effect in Vite's
// default Node `ssr` environment.
const shouldForceEffectEntries = (name, config) => {
    const consumer = config.consumer ?? (name === 'client' ? 'client' : 'server');
    const isClientEnvironment = consumer === 'client';
    const isDiscoveryEnabled = config.optimizeDeps?.noDiscovery === false;
    const isExplicitOptimizationEnabled = Array.isArrayNonEmpty(config.optimizeDeps?.include ?? []);
    return (isClientEnvironment || isDiscoveryEnabled || isExplicitOptimizationEnabled);
};
const Event = Data.taggedEnum();
const makeState = Effect.gen(function* () {
    const preservedModels = yield* Ref.make(HashMap.empty());
    const connectedRuntimes = yield* Ref.make(HashMap.empty());
    const nextSequence = yield* Ref.make(0);
    const state = {
        preservedModels,
        connectedRuntimes,
        nextSequence,
        mcpClients: new Set(),
        trackedClients: new WeakSet(),
    };
    return state;
});
const encodeResponseFrameJson = Schema.encodeUnknownSync(Schema.fromJsonString(ResponseFrame));
class WebSocketSendFailed extends Data.TaggedError('WebSocketSendFailed') {
}
const byConnectionOrder = Order.mapInput(Order.Number, ({ sequence }) => sequence);
// HANDLERS
const handlePreserveModelReceived = (state, payload) => Exit.match(Schema.decodeUnknownExit(PreserveModelMessage)(payload), {
    onFailure: error => Console.warn('[foldkit:preserve] failed to decode preserve-model payload', error),
    onSuccess: ({ id, model, isReloadFlush }) => Ref.update(state.preservedModels, current => {
        const existingFlag = Option.exists(HashMap.get(current, id), ({ isReloadFlush }) => isReloadFlush);
        const entry = {
            model,
            isReloadFlush: isReloadFlush === true || existingFlag,
        };
        return HashMap.set(current, id, entry);
    }),
});
const handleDiscardModelReceived = (state, payload) => Exit.match(Schema.decodeUnknownExit(DiscardModelMessage)(payload), {
    onFailure: error => Console.warn('[foldkit:preserve] failed to decode discard-model payload', error),
    onSuccess: ({ id }) => Ref.update(state.preservedModels, HashMap.remove(id)),
});
const handleRequestModelReceived = (server, state, payload) => Exit.match(Schema.decodeUnknownExit(RequestModelMessage)(payload), {
    onFailure: error => Console.warn('[foldkit:preserve] failed to decode request-model payload', error),
    onSuccess: ({ id }) => Effect.gen(function* () {
        const current = yield* Ref.get(state.preservedModels);
        const sendRestore = (model) => Effect.gen(function* () {
            const frame = RestoreModelMessage.make({ id, model });
            const encoded = yield* Schema.encodeEffect(RestoreModelMessage)(frame);
            yield* Effect.try({
                try: () => server.ws.send('foldkit:restore-model', encoded),
                catch: cause => new WebSocketSendFailed({ cause }),
            });
        }).pipe(Effect.catch(error => Console.warn('[foldkit:preserve] failed to send restore-model payload', error)));
        yield* Option.match(HashMap.get(current, id), {
            onNone: () => sendRestore(undefined),
            onSome: entry => {
                if (entry.isReloadFlush) {
                    const served = { ...entry, isReloadFlush: false };
                    return Ref.update(state.preservedModels, HashMap.set(id, served)).pipe(Effect.flatMap(() => sendRestore(entry.model)));
                }
                return Ref.update(state.preservedModels, HashMap.remove(id)).pipe(Effect.flatMap(() => sendRestore(undefined)));
            },
        });
    }),
});
const handleHotUpdateFired = (state) => Ref.update(state.preservedModels, current => HashMap.map(current, entry => ({ ...entry, isReloadFlush: true })));
const handleBrowserEventFrameReceived = (state, data, client) => Exit.match(Schema.decodeUnknownExit(EventFrame)(data), {
    onFailure: error => Console.warn('[foldkit:devTools] failed to decode browser event frame', error),
    onSuccess: frame => DevToolsEvent.match(frame.event, {
        EventConnected: event => handleConnectedEvent(state, event, client),
        EventDisconnected: event => handleDisconnectedEvent(state, event),
    }),
});
const handleConnectedEvent = (state, event, client) => Effect.gen(function* () {
    const sequence = yield* Ref.getAndUpdate(state.nextSequence, Number.increment);
    const connectedRuntime = {
        runtime: event.runtime,
        sequence,
        client,
    };
    yield* Ref.update(state.connectedRuntimes, HashMap.set(event.runtime.connectionId, connectedRuntime));
    yield* Console.log(`[foldkit:devTools] runtime connected: ${event.runtime.connectionId} (${event.runtime.title})`);
});
const handleDisconnectedEvent = (state, event) => Effect.gen(function* () {
    yield* Ref.update(state.connectedRuntimes, HashMap.remove(event.connectionId));
    yield* Console.log(`[foldkit:devTools] runtime disconnected: ${event.connectionId}`);
});
const handleViteClientClosed = (state, client) => Effect.gen(function* () {
    const prunedConnectionIds = yield* Ref.modify(state.connectedRuntimes, current => [
        pipe(current, HashMap.filter(connectedRuntime => connectedRuntime.client === client), HashMap.keys, Array.fromIterable),
        HashMap.filter(current, connectedRuntime => connectedRuntime.client !== client),
    ]);
    yield* Effect.forEach(prunedConnectionIds, connectionId => Console.log(`[foldkit:devTools] runtime pruned (socket close): ${connectionId}`), { discard: true });
});
const handleBrowserResponseFrameReceived = (state, data) => Exit.match(Schema.decodeUnknownExit(ResponseFrame)(data), {
    onFailure: error => Console.warn('[foldkit:devTools] failed to decode browser response frame', error),
    onSuccess: frame => broadcastResponseToMcpClients(state, frame),
});
const broadcastResponseToMcpClients = (state, frame) => Effect.gen(function* () {
    const payload = encodeResponseFrameJson(frame);
    yield* Effect.sync(() => {
        for (const client of state.mcpClients) {
            if (client.readyState === client.OPEN) {
                client.send(payload);
            }
        }
    });
});
const handleMcpClientConnected = (state, client) => Effect.gen(function* () {
    const total = yield* Effect.sync(() => state.mcpClients.add(client).size);
    yield* Console.log(`[foldkit:devTools] MCP client connected (${total} total)`);
});
const handleMcpClientDisconnected = (state, client) => Effect.gen(function* () {
    const remaining = yield* Effect.sync(() => {
        state.mcpClients.delete(client);
        return state.mcpClients.size;
    });
    yield* Console.log(`[foldkit:devTools] MCP client disconnected (${remaining} remaining)`);
});
const handleMcpRequestReceived = (server, state, client, raw) => Exit.match(Schema.decodeExit(Schema.fromJsonString(RequestFrame))(raw), {
    onFailure: error => Console.warn('[foldkit:devTools] failed to decode MCP request frame', error),
    onSuccess: frame => Match.value(frame.request).pipe(Match.tag('RequestListRuntimes', () => replyListRuntimes(state, client, frame.id)), Match.orElse(() => routeRequestToRuntime(server, state, client, frame))),
});
const sendToRequester = (client, responseFrame) => Effect.sync(() => {
    if (client.readyState === client.OPEN) {
        client.send(encodeResponseFrameJson(responseFrame));
    }
});
const replyListRuntimes = (state, client, requestId) => Effect.gen(function* () {
    const runtimes = pipe(yield* Ref.get(state.connectedRuntimes), HashMap.values, Array.fromIterable, Array.sort(byConnectionOrder), Array.map(({ runtime }) => runtime));
    yield* sendToRequester(client, {
        id: requestId,
        response: Response.ResponseRuntimes({ runtimes }),
    });
});
const routeRequestToRuntime = (server, state, client, frame) => Effect.gen(function* () {
    const connectedRuntimes = yield* Ref.get(state.connectedRuntimes);
    const maybeUnknownConnectionId = Option.filter(frame.maybeConnectionId, connectionId => !HashMap.has(connectedRuntimes, connectionId));
    if (Option.isSome(maybeUnknownConnectionId)) {
        yield* sendToRequester(client, {
            id: frame.id,
            response: Response.ResponseError({
                reason: `No connected Foldkit Runtime has the id ${maybeUnknownConnectionId.value}. Call foldkit_list_runtimes for the current ids.`,
            }),
        });
    }
    else {
        yield* forwardRequestToBrowsers(server, frame);
    }
});
const forwardRequestToBrowsers = (server, frame) => Effect.gen(function* () {
    const encoded = yield* Schema.encodeEffect(RequestFrame)(frame);
    yield* Effect.try({
        try: () => server.ws.send('foldkit:devTools:request', encoded),
        catch: cause => new WebSocketSendFailed({ cause }),
    });
}).pipe(Effect.catch(error => Console.warn('[foldkit:devTools] failed to send request frame', error)));
// EVENT DISPATCH
const dispatchEvent = (server, state, event) => Match.value(event).pipe(Match.tagsExhaustive({
    PreserveModelReceived: ({ payload }) => handlePreserveModelReceived(state, payload),
    DiscardModelReceived: ({ payload }) => handleDiscardModelReceived(state, payload),
    RequestModelReceived: ({ payload }) => handleRequestModelReceived(server, state, payload),
    BrowserEventFrameReceived: ({ data, client }) => handleBrowserEventFrameReceived(state, data, client),
    BrowserResponseFrameReceived: ({ data }) => handleBrowserResponseFrameReceived(state, data),
    ViteClientClosed: ({ client }) => handleViteClientClosed(state, client),
    HotUpdateFired: () => handleHotUpdateFired(state),
    McpClientConnected: ({ client }) => handleMcpClientConnected(state, client),
    McpClientDisconnected: ({ client }) => handleMcpClientDisconnected(state, client),
    McpRequestReceived: ({ client, raw }) => handleMcpRequestReceived(server, state, client, raw),
}));
// VITE WS BRIDGE
const trackClientClose = (state, client, enqueue) => {
    if (state.trackedClients.has(client)) {
        return;
    }
    state.trackedClients.add(client);
    client.socket.on('close', () => enqueue(Event.ViteClientClosed({ client })));
};
const registerViteWsHandlers = (server, state, enqueue) => Effect.sync(() => {
    server.ws.on('foldkit:preserve-model', payload => enqueue(Event.PreserveModelReceived({ payload })));
    server.ws.on('foldkit:discard-model', payload => enqueue(Event.DiscardModelReceived({ payload })));
    server.ws.on('foldkit:request-model', payload => enqueue(Event.RequestModelReceived({ payload })));
    server.ws.on('foldkit:devTools:event', (data, client) => {
        trackClientClose(state, client, enqueue);
        enqueue(Event.BrowserEventFrameReceived({ data, client }));
    });
    server.ws.on('foldkit:devTools:response', (data) => enqueue(Event.BrowserResponseFrameReceived({ data })));
});
// MCP RELAY
// NOTE: Vite starts a replacement server before closing the old one. A
// configured relay port can stay occupied during the overlap, so binding
// retries for four seconds.
const RELAY_BIND_RETRY_DELAY = Duration.millis(100);
const RELAY_BIND_RETRY_COUNT = 40;
const RELAY_PATH = '/__foldkit/devtools-mcp';
const RELAY_LOOPBACK_HOST = '127.0.0.1';
const RELAY_CONFIGURED_PORT_HOST = 'localhost';
const RELAY_TOKEN_PARAMETER = 'token';
const RELAY_TOKEN_BYTES = 32;
const RELAY_CHALLENGE_HEADER = 'x-foldkit-relay-challenge';
const RELAY_CLIENT_PROOF_HEADER = 'x-foldkit-relay-client-proof';
const RELAY_SERVER_PROOF_HEADER = 'X-Foldkit-Relay-Server-Proof';
const RELAY_CHALLENGE_PATTERN = /^[0-9a-f]{64}$/;
const RELAY_PROOF_PATTERN = /^[0-9a-f]{64}$/;
const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;
const NOT_FOUND = 404;
const UPGRADE_REQUIRED = 426;
const UPGRADE_REQUIRED_BODY = 'Upgrade Required';
const REFUSED_UPGRADE_REASONS = {
    [BAD_REQUEST]: 'Bad Request',
    [UNAUTHORIZED]: 'Unauthorized',
    [NOT_FOUND]: 'Not Found',
};
class RelayBindFailed extends Data.TaggedError('RelayBindFailed') {
}
const isPortInUse = (error) => Predicate.hasProperty(error, 'code') && error.code === 'EADDRINUSE';
const relayId = Effect.gen(function* () {
    const secureRandom = yield* SecureRandom.SecureRandom;
    return yield* secureRandom.uuidV4();
});
const attachRelayHandlers = (wss, enqueue) => {
    wss.on('connection', client => {
        enqueue(Event.McpClientConnected({ client }));
        client.on('message', raw => enqueue(Event.McpRequestReceived({ client, raw: raw.toString() })));
        client.on('close', () => enqueue(Event.McpClientDisconnected({ client })));
        client.on('error', error => {
            console.error('[foldkit:devTools] MCP client error', error);
        });
    });
};
const parseRequestUrl = Option.liftThrowable((request) => new URL(request.url ?? '/', 'http://relay'));
const boundPort = (address) => address === null || Predicate.isString(address)
    ? Option.none()
    : Option.some(address.port);
const relayHasNoBoundPort = () => new Error('[foldkit:devTools] the MCP relay listener has no bound port');
const relayToken = Effect.gen(function* () {
    const secureRandom = yield* SecureRandom.SecureRandom;
    const bytes = yield* secureRandom.randomBytes(RELAY_TOKEN_BYTES);
    return Buffer.from(bytes).toString('hex');
});
const relayUrlForLog = (url) => {
    const parsed = new URL(url);
    parsed.search = '';
    return parsed.toString();
};
const withRelayToken = (url, token) => {
    url.search = '';
    url.searchParams.set(RELAY_TOKEN_PARAMETER, token);
    return url.toString();
};
const requestPresentsToken = (url, token) => {
    const maybePresented = Option.fromNullishOr(url.searchParams.get(RELAY_TOKEN_PARAMETER));
    const expected = Buffer.from(token, 'utf8');
    return Option.exists(maybePresented, presented => {
        const actual = Buffer.from(presented, 'utf8');
        return (expected.length === actual.length && timingSafeEqual(expected, actual));
    });
};
const computeRelayProof = (token, role, challenge) => createHmac('sha256', token).update(`${role}:${challenge}`).digest('hex');
const requestPresentsProof = (request, token) => {
    const challenge = request.headers[RELAY_CHALLENGE_HEADER];
    const presented = request.headers[RELAY_CLIENT_PROOF_HEADER];
    if (!Predicate.isString(challenge) ||
        !RELAY_CHALLENGE_PATTERN.test(challenge) ||
        !Predicate.isString(presented) ||
        !RELAY_PROOF_PATTERN.test(presented)) {
        return false;
    }
    const expected = Buffer.from(computeRelayProof(token, 'client', challenge), 'hex');
    const actual = Buffer.from(presented, 'hex');
    return timingSafeEqual(expected, actual);
};
const refuseUpgrade = (socket, status) => {
    socket.on('error', () => socket.destroy());
    socket.once('finish', () => socket.destroy());
    socket.end(`HTTP/1.1 ${status} ${REFUSED_UPGRADE_REASONS[status]}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
};
const loopbackRelayUrl = (httpServer, token) => {
    const port = Option.getOrThrowWith(boundPort(httpServer.address()), relayHasNoBoundPort);
    const url = new URL(`ws://${RELAY_LOOPBACK_HOST}:${port}${RELAY_PATH}`);
    return withRelayToken(url, token);
};
const acceptRelayUpgrades = (httpServer, id, token, enqueue) => Effect.sync(() => {
    const wss = new WebSocketServer({ noServer: true });
    attachRelayHandlers(wss, enqueue);
    wss.on('headers', (headers, request) => {
        const challenge = request.headers[RELAY_CHALLENGE_HEADER];
        if (Predicate.isString(challenge) &&
            RELAY_CHALLENGE_PATTERN.test(challenge)) {
            headers.push(`${RELAY_SERVER_PROOF_HEADER}: ${computeRelayProof(token, 'server', challenge)}`);
        }
    });
    httpServer.on('upgrade', (request, socket, head) => {
        const maybeUrl = parseRequestUrl(request);
        if (Option.isNone(maybeUrl)) {
            refuseUpgrade(socket, BAD_REQUEST);
            return;
        }
        const url = maybeUrl.value;
        if (url.pathname !== RELAY_PATH) {
            refuseUpgrade(socket, NOT_FOUND);
            return;
        }
        if (!requestPresentsToken(url, token) &&
            !requestPresentsProof(request, token)) {
            refuseUpgrade(socket, UNAUTHORIZED);
            return;
        }
        wss.handleUpgrade(request, socket, head, client => {
            wss.emit('connection', client, request);
        });
    });
    return {
        id,
        wss,
        url: loopbackRelayUrl(httpServer, token),
        closeListener: () => {
            httpServer.close();
        },
    };
});
const answerPlainRequest = (_request, response) => {
    response
        .writeHead(UPGRADE_REQUIRED, {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Content-Type': 'text/plain',
        'Content-Length': Buffer.byteLength(UPGRADE_REQUIRED_BODY),
    })
        .end(UPGRADE_REQUIRED_BODY);
};
const bindLoopbackHttpServer = Effect.callback(resume => {
    const httpServer = createHttpServer(answerPlainRequest);
    const onBindFailed = (cause) => {
        httpServer.close();
        resume(Effect.fail(new RelayBindFailed({ maybePort: Option.none(), cause })));
    };
    httpServer.once('error', onBindFailed);
    httpServer.listen(0, RELAY_LOOPBACK_HOST, () => {
        httpServer.off('error', onBindFailed);
        httpServer.on('error', error => {
            console.error('[foldkit:devTools] MCP relay error', error);
        });
        resume(Effect.succeed(httpServer));
    });
    return Effect.sync(() => {
        httpServer.close();
    });
});
const bindLoopbackRelay = (id, token, enqueue) => Effect.flatMap(bindLoopbackHttpServer, httpServer => acceptRelayUpgrades(httpServer, id, token, enqueue));
const bindStandaloneRelay = (port, id, enqueue) => Effect.callback(resume => {
    const wss = new WebSocketServer({ port });
    attachRelayHandlers(wss, enqueue);
    const onListening = () => {
        wss.off('error', onBindFailed);
        wss.on('error', error => {
            console.error('[foldkit:devTools] MCP relay error', error);
        });
        const listeningPort = Option.getOrThrowWith(boundPort(wss.address()), relayHasNoBoundPort);
        resume(Effect.succeed({
            id,
            wss,
            url: `ws://${RELAY_CONFIGURED_PORT_HOST}:${listeningPort}`,
            closeListener: () => undefined,
        }));
    };
    const onBindFailed = (cause) => {
        wss.off('listening', onListening);
        wss.close();
        resume(Effect.fail(new RelayBindFailed({ maybePort: Option.some(port), cause })));
    };
    wss.once('listening', onListening);
    wss.once('error', onBindFailed);
});
const reportRelayBindFailed = (maybePort, cause) => {
    const where = Option.match(maybePort, {
        onNone: () => 'an assigned loopback port',
        onSome: port => `port ${port}`,
    });
    if (Option.isSome(maybePort) && isPortInUse(cause)) {
        const port = maybePort.value;
        return Console.error(`\n[foldkit:devTools] Port ${port} is in use; the MCP relay did not start.\n` +
            `[foldkit:devTools] Stop the process using that port, or remove \`devToolsMcpPort\` from your Vite config to use automatic discovery.\n` +
            `[foldkit:devTools] If you choose another fixed port, set \`FOLDKIT_DEVTOOLS_MCP_PORT\` to match.\n`);
    }
    else {
        return Console.error(`[foldkit:devTools] MCP relay failed to start on ${where}; continuing without the relay`, cause);
    }
};
const unpublishedRelayMessage = (reason) => `[foldkit:devTools] Cannot publish the MCP relay address: ${reason}. Set matching devToolsMcpPort and FOLDKIT_DEVTOOLS_MCP_PORT values for MCP access on a trusted network, or set FOLDKIT_DEVTOOLS_RELAY_DIRECTORY to a directory private to your user.`;
const publishRelay = (root, relay) => Effect.gen(function* () {
    const startedAt = yield* Clock.currentTimeMillis;
    const directory = yield* publishRelayRecord({
        version: RELAY_RECORD_VERSION,
        id: relay.id,
        root,
        url: relay.url,
        pid: process.pid,
        startedAt,
    }, relayRegistryTrust);
    return Option.some(directory);
}).pipe(Effect.catchTag('RelayRegistryDirectoryRefused', ({ directory, reason }) => Effect.as(Console.error(unpublishedRelayMessage(`the registry directory ${directory} ${reason}`)), Option.none())), Effect.catch(error => Effect.as(Console.error(unpublishedRelayMessage('the registry could not be written'), error), Option.none())));
const startMcpRelay = (server, devToolsMcpPort, enqueue) => {
    const root = server.config.root;
    return Effect.gen(function* () {
        const publishedDirectory = yield* Ref.make(Option.none());
        // NOTE: A configured port accepts unauthenticated connections on every
        // interface. An assigned port binds to loopback and requires discovery.
        const acquire = Effect.gen(function* () {
            const id = yield* relayId;
            if (devToolsMcpPort !== undefined) {
                return yield* bindStandaloneRelay(devToolsMcpPort, id, enqueue);
            }
            const token = yield* relayToken;
            return yield* bindLoopbackRelay(id, token, enqueue);
        });
        return yield* Effect.acquireRelease(acquire, relay => Effect.gen(function* () {
            const maybeDirectory = yield* Ref.get(publishedDirectory);
            if (Option.isSome(maybeDirectory)) {
                yield* retireRelayRecord(relay.id, maybeDirectory.value).pipe(Effect.catch(error => Console.error('[foldkit:devTools] could not remove the MCP relay registry record', error)));
            }
            relay.closeListener();
            for (const client of relay.wss.clients) {
                client.terminate();
            }
            relay.wss.close();
            yield* Console.log('[foldkit:devTools] MCP relay stopped');
        })).pipe(Effect.retry({
            while: ({ cause }) => isPortInUse(cause),
            times: RELAY_BIND_RETRY_COUNT,
            schedule: Schedule.spaced(RELAY_BIND_RETRY_DELAY),
        }), Effect.tap(relay => Console.log(`[foldkit:devTools] MCP relay listening at ${relayUrlForLog(relay.url)}`)), Effect.tap(relay => Effect.uninterruptible(publishRelay(root, relay).pipe(Effect.flatMap(maybeDirectory => Ref.set(publishedDirectory, maybeDirectory))))), Effect.catchTag('RelayBindFailed', ({ maybePort, cause }) => reportRelayBindFailed(maybePort, cause)));
    });
};
// NOTE: A Vitest run can override its mode, but still carries Vitest plugins.
// Starting a relay there can contend with the project's dev server.
const isTestRun = (server) => server.config.mode === 'test' ||
    server.config.plugins.some(plugin => plugin.name === 'vitest' || plugin.name.startsWith('vitest:'));
// PROGRAM
const main = (server, events, options) => Effect.gen(function* () {
    const state = yield* makeState;
    const enqueue = (event) => {
        Queue.offerUnsafe(events, event);
    };
    yield* registerViteWsHandlers(server, state, enqueue);
    // NOTE: Forked rather than awaited because binding the relay can retry for
    // seconds. Model preservation is independent of the relay, and the runtime
    // gives up on its boot-time model request in well under a second, so
    // sequencing the dispatch loop behind the bind would cost model
    // preservation whenever the port is contended.
    if (options.devToolsMcpPort !== false && !isTestRun(server)) {
        yield* Effect.forkScoped(startMcpRelay(server, options.devToolsMcpPort, enqueue));
    }
    yield* Stream.fromQueue(events).pipe(Stream.runForEach(event => dispatchEvent(server, state, event)));
});
// PLUGIN ENTRY
/**
 * Foldkit's Vite plugin set: the view-identity branding transform and
 * DevTools overlay injection (dev and build), plus Model preservation across
 * reloads and the optional DevTools MCP relay (dev only). Returned as
 * an array; Vite flattens nested plugin arrays, so `plugins: [foldkit()]`
 * keeps working.
 */
const relayRegistryLayer = Layer.provideMerge(NodeChildProcessSpawner.layer, Layer.mergeAll(NodeFileSystem.layer, NodePath.layer, NodeCrypto.layerSecureRandom));
export const foldkit = (options = {}) => {
    // NOTE: During a Vite restart, old and new servers overlap. Separate queues
    // and fibers keep their events and shutdowns attached to the right server.
    const mainRuns = new WeakMap();
    const stopMain = (config) => Effect.suspend(() => {
        const run = mainRuns.get(config);
        mainRuns.delete(config);
        if (run === undefined) {
            return Effect.void;
        }
        else {
            return Fiber.interrupt(run.fiber);
        }
    });
    const reloadPlugin = {
        name: 'foldkit',
        apply: 'serve',
        // NOTE: The `post` order runs this hook after every default-order
        // `configEnvironment` hook, so the predicate sees discovery or includes
        // that another plugin turns on there.
        configEnvironment: {
            order: 'post',
            handler: (name, config) => shouldForceEffectEntries(name, config)
                ? { optimizeDeps: { include: [...FORCE_INCLUDED_EFFECT_ENTRIES] } }
                : undefined,
        },
        configureServer: server => {
            const events = Effect.runSync(Queue.unbounded());
            // NOTE: The default ConfigProvider snapshots the environment. Create a
            // fresh one so a restarted server sees current values.
            const fiber = Effect.runFork(Effect.scoped(main(server, events, options)).pipe(Effect.provide(relayRegistryLayer), Effect.provideService(ConfigProvider.ConfigProvider, ConfigProvider.fromEnv())));
            mainRuns.set(server.config, { events, fiber });
        },
        // NOTE: Middleware mode has no HTTP server to close. Vite still calls
        // `closeBundle`, so relay cleanup belongs here.
        closeBundle() {
            return Effect.runPromise(stopMain(this.environment.getTopLevelConfig()));
        },
        handleHotUpdate: ({ server, modules, }) => {
            if (modules.length === 0) {
                return;
            }
            server.ws.send({ type: 'full-reload' });
            const run = mainRuns.get(server.config);
            if (run !== undefined) {
                Queue.offerUnsafe(run.events, Event.HotUpdateFired());
            }
            return [];
        },
    };
    const resolutionPlugin = {
        name: 'foldkit:resolution',
        config: async (userConfig, { command }) => {
            const foldkitPackages = await crawlFoldkitPackages(userConfig.root ?? process.cwd(), command === 'build', userConfig);
            return {
                resolve: {
                    dedupe: foldkitPackages.dedupe,
                    noExternal: foldkitPackages.noExternal,
                },
                ssr: {
                    noExternal: foldkitPackages.noExternal,
                },
                environments: {
                    ssr: {
                        resolve: {
                            noExternal: foldkitPackages.noExternal,
                        },
                    },
                },
            };
        },
        configEnvironment: () => ({
            optimizeDeps: {
                exclude: ['foldkit'],
            },
        }),
    };
    const shared = [
        resolutionPlugin,
        ...foldkitBuildToken(options.buildId),
        foldkitViewIdentity(),
        devToolsOverlayPlugin(),
        reloadPlugin,
    ];
    if (options.ssr === undefined) {
        return shared;
    }
    const { build, ...ssr } = options.ssr;
    if (ssr.clientEntry !== undefined && ssr.containerId !== undefined) {
        throw new Error('[foldkit] containerId belongs to an HTML template. A clientEntry build takes its complete document from renderDocument instead.');
    }
    const servePages = foldkitSsr({
        ...ssr,
        ...(options.buildId === undefined ? {} : { buildId: options.buildId }),
        quietStandDown: build !== undefined && build !== false,
    });
    if (build === undefined || build === false) {
        return [...shared, servePages];
    }
    if (ssr.clientEntry === undefined) {
        throw new Error('[foldkit] ssr.build requires ssr.clientEntry to name the browser script and the server entry to export renderDocument.');
    }
    return [
        ...shared,
        servePages,
        foldkitBuild(ssr.serverEntry, {
            ...(build === true ? {} : build),
            clientEntry: ssr.clientEntry,
        }),
    ];
};
