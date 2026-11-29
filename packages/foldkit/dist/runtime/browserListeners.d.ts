import { UrlRequest } from '../navigation/urlRequest.js';
import { Url } from '../url/index.js';
/** Configuration for URL routing with handlers for URL requests and URL changes. */
export type RoutingConfig<Message> = Readonly<{
    onUrlRequest: (request: UrlRequest) => Message;
    onUrlChange: (url: Url) => Message;
}>;
export declare const addNavigationEventListeners: <Message>(dispatch: (message: Message) => void, routingConfig: RoutingConfig<Message>) => (() => void);
export declare const addLinkClickListener: <Message>(dispatch: (message: Message) => void, routingConfig: RoutingConfig<Message>) => (() => void);
//# sourceMappingURL=browserListeners.d.ts.map