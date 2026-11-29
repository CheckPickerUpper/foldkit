import { Cause, Exit, Function, Option, Predicate, Schema } from 'effect';
import { __makeInboundChannel, } from '../port/index.js';
export const makeHostConnector = () => {
    let isDisposed = false;
    let maybeDeliverInbound = Option.none();
    const pendingInboundSends = [];
    const listenersByPort = new Map();
    const sendInbound = (portName, port, value) => {
        if (isDisposed) {
            return Exit.void;
        }
        const decodeExit = Schema.decodeUnknownExit(port.schema)(value);
        Exit.match(decodeExit, {
            onFailure: cause => {
                console.error(`[foldkit] Inbound port "${portName}" rejected a value:`, Cause.squash(cause));
            },
            onSuccess: decodedValue => {
                Option.match(maybeDeliverInbound, {
                    onNone: () => {
                        pendingInboundSends.push({ port, value: decodedValue });
                    },
                    onSome: deliverInbound => deliverInbound(port, decodedValue),
                });
            },
        });
        return Exit.asVoid(decodeExit);
    };
    const addListener = (port, listener) => {
        if (isDisposed) {
            return Function.constVoid;
        }
        const listeners = listenersByPort.get(port) ?? new Set();
        listenersByPort.set(port, listeners);
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    };
    // NOTE: delivery is deferred to a microtask so a host listener never runs
    // inside the runtime's Command fiber (a listener that synchronously calls
    // send or dispose must not re-enter the runtime), and so a host that
    // subscribes synchronously right after embed() returns still receives
    // emissions from init Commands.
    const deliverOutbound = (port, encodedValue) => {
        if (isDisposed) {
            return;
        }
        queueMicrotask(() => {
            if (isDisposed) {
                return;
            }
            const listeners = listenersByPort.get(port) ?? new Set();
            listeners.forEach(listener => {
                try {
                    listener(encodedValue);
                }
                catch (listenerError) {
                    console.error('[foldkit] An outbound port listener threw:', listenerError);
                }
            });
        });
    };
    const bind = (deliverInbound) => {
        maybeDeliverInbound = Option.some(deliverInbound);
        const flushedSends = pendingInboundSends.splice(0);
        flushedSends.forEach(({ port, value }) => deliverInbound(port, value));
    };
    const unbind = () => {
        maybeDeliverInbound = Option.none();
    };
    const dispose = () => {
        isDisposed = true;
        pendingInboundSends.length = 0;
        listenersByPort.forEach(listeners => listeners.clear());
        listenersByPort.clear();
    };
    return { sendInbound, addListener, deliverOutbound, bind, unbind, dispose };
};
export const makePortChannels = (ports, maybeConnector) => {
    const inboundChannelsByPort = new Map();
    Object.values(ports.inbound ?? {}).forEach(port => {
        inboundChannelsByPort.set(port, __makeInboundChannel());
    });
    const outboundPorts = new Set(Object.values(ports.outbound ?? {}));
    const channels = {
        isConfigured: true,
        lookupInbound: port => Option.fromNullishOr(inboundChannelsByPort.get(port)),
        lookupOutbound: port => outboundPorts.has(port)
            ? Option.some(encodedValue => Option.match(maybeConnector, {
                onNone: Function.constVoid,
                onSome: connector => connector.deliverOutbound(port, encodedValue),
            }))
            : Option.none(),
    };
    const deliverInbound = (port, value) => {
        Option.match(Option.fromNullishOr(inboundChannelsByPort.get(port)), {
            onNone: Function.constVoid,
            onSome: channel => channel.deliver(value),
        });
    };
    return { channels, deliverInbound };
};
export const validatePorts = (ports) => {
    const inboundEntries = Object.entries(ports.inbound ?? {});
    const outboundEntries = Object.entries(ports.outbound ?? {});
    const inboundNames = new Set(inboundEntries.map(([name]) => name));
    outboundEntries.forEach(([name]) => {
        if (inboundNames.has(name)) {
            throw new Error(`[foldkit] Port name "${name}" appears in both inbound and outbound. ` +
                'Port names share one namespace on the EmbedHandle, so each name ' +
                'must be unique across both records.');
        }
    });
    const seenPorts = new Set();
    const allEntries = [...inboundEntries, ...outboundEntries];
    allEntries.forEach(([name, port]) => {
        if (seenPorts.has(port)) {
            throw new Error(`[foldkit] The Port registered as "${name}" is also registered under ` +
                'another name. Each entry in the ports record needs its own ' +
                'Port.inbound or Port.outbound value.');
        }
        seenPorts.add(port);
    });
};
export const buildPortHandles = (ports, connector) => {
    const handles = {};
    if (Predicate.isNotUndefined(ports)) {
        Object.entries(ports.inbound ?? {}).forEach(([portName, port]) => {
            handles[portName] = {
                send: (value) => connector.sendInbound(portName, port, value),
            };
        });
        Object.entries(ports.outbound ?? {}).forEach(([portName, port]) => {
            handles[portName] = {
                subscribe: (listener) => connector.addListener(port, listener),
            };
        });
    }
    /* eslint-disable-next-line @typescript-eslint/consistent-type-assertions */
    return handles;
};
