import type { Document, Html, HtmlBuilder } from '../html/index.js';
/** Checks lazy cache reuse by rendering `view` twice with the same `model`.
 *  Throws if a lazy call misses its cache on the second render. The error
 *  identifies each slot, includes the key for keyed calls, and explains the
 *  miss. `ArgumentsChanged` also lists the changed argument indices. Slot
 *  numbers identify lazy instances in the order they are first called on
 *  the second render.
 *
 *  Throws when the second render makes no lazy calls. Supply a Model that
 *  renders the memoized content to test. Check states that render different
 *  content separately. When an outer lazy cache hit skips a child view,
 *  test the child view directly to check its lazy calls.
 *
 *  ```ts
 *  import { Lazy } from 'foldkit/test'
 *
 *  test('reuses lazy views for an unchanged Model', () => {
 *    Lazy.expectAllReused({ view, model: initialModel })
 *  })
 *  ```
 */
export declare const expectAllReused: <Model, Message>(config: Readonly<{
    view: (model: Model, h: HtmlBuilder<Message>) => Html | Document;
    model: Model;
}>) => void;
//# sourceMappingURL=lazy.d.ts.map