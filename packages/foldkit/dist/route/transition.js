import { Option } from 'effect';
/** Builds the {@link Transition} for an in-app navigation, from the route
 *  the Model still holds to the route the new URL parsed to. Arguments
 *  read in travel order: previous first, next second. */
export const make = (previousRoute, nextRoute) => ({
    maybePreviousRoute: Option.some(previousRoute),
    nextRoute,
});
/** Builds the {@link Transition} for a cold load (a direct visit, a
 *  bookmark, a reload). There is no previous route, so {@link isEntering}
 *  counts the transition as an entry. */
export const coldLoad = (nextRoute) => ({
    maybePreviousRoute: Option.none(),
    nextRoute,
});
/** The route a transition entered, whichever route that was:
 *  `Some(nextRoute)` when the next route's tag differs from the previous
 *  route's (a cold load counts as an entry), `None` when the transition
 *  stayed within one route, for example between two ids of one detail
 *  route. Match on the result to dispatch entry Commands for many routes
 *  in one place. For a single named route, {@link entered} narrows to its
 *  tag and {@link isEntering} is the plain predicate form. */
export const enteredAny = ({ maybePreviousRoute, nextRoute, }) => Option.match(maybePreviousRoute, {
    onNone: () => Option.some(nextRoute),
    onSome: previous => previous._tag === nextRoute._tag ? Option.none() : Option.some(nextRoute),
});
const hasTag = (routeTag) => (route) => route._tag === routeTag;
/** The route a transition entered, narrowed to the given tag: `Some` of
 *  the entered route when this transition entered it, and `None`
 *  otherwise. The entry Command for a detail route usually needs the
 *  route's payload, and this returns it typed. {@link enteredAny} is the
 *  form that answers for every route at once. */
export const entered = (transition, routeTag) => Option.filter(enteredAny(transition), hasTag(routeTag));
/** The route a transition left, whichever route that was:
 *  `Some(previousRoute)` when the previous route's tag differs from the
 *  next route's, `None` on a cold load or when the transition stayed
 *  within one route. For one-shot Commands on the way out, saving a
 *  draft, recording that a visit ended. Things that live while a route is
 *  active, listeners, timers, handles, belong to a Subscription or
 *  ManagedResource condition on the Model instead, which also ends them
 *  when the route state disappears for reasons other than navigation.
 *  {@link exited} narrows to a single tag. */
export const exitedAny = ({ maybePreviousRoute, nextRoute, }) => Option.filter(maybePreviousRoute, previousRoute => previousRoute._tag !== nextRoute._tag);
/** The route a transition left, narrowed to the given tag: `Some` of the
 *  exited route when this transition left it, and `None` otherwise.
 *  {@link exitedAny} is the form that answers for every route at once. */
export const exited = (transition, routeTag) => Option.filter(exitedAny(transition), hasTag(routeTag));
/** Both sides of a within-route navigation: `Some` of the previous and
 *  next routes, narrowed to the given tag, when the transition stayed on
 *  that route, and `None` when it entered it, left it, or never touched
 *  it. A cold load stays nowhere. For reacting to payload changes within
 *  one route, a detail id, a search text, when the previous value
 *  matters; when it does not, the ChangedUrl handler already has the next
 *  route. There is no tagless counterpart to this the way
 *  {@link enteredAny} answers for {@link entered}: without a tag the two
 *  sides of a stay could not narrow to the same route variant together,
 *  so matching on one would leave the other typed as the whole union. */
export const stayed = (transition, routeTag) => {
    const { maybePreviousRoute, nextRoute } = transition;
    const isTagged = hasTag(routeTag);
    return Option.flatMap(maybePreviousRoute, previousRoute => isTagged(previousRoute) && isTagged(nextRoute)
        ? Option.some({ previousRoute, nextRoute })
        : Option.none());
};
/** Predicate for "this transition entered the given route": the next
 *  route carries the tag and the previous route did not (a cold load
 *  counts as an entry). Navigating within the same route, for example
 *  between two ids of one detail route, is not an entry. The boolean
 *  view of {@link entered}: when the entry Command needs the route's
 *  payload, use that instead. The route union is inferred from the
 *  transition argument, so the tag is checked against the union's
 *  tags. */
export const isEntering = (transition, routeTag) => Option.isSome(entered(transition, routeTag));
/** Whether the transition left the selected route. A cold load never exits.
 *  Use {@link exited} when its payload is needed. */
export const isExiting = (transition, routeTag) => Option.isSome(exited(transition, routeTag));
/** Whether both routes have the selected tag. A cold load never stays. Use
 *  {@link stayed} for both payloads. */
export const isStaying = (transition, routeTag) => Option.isSome(stayed(transition, routeTag));
const matchTransition = (transition, routeTag, handlers) => {
    const { maybePreviousRoute, nextRoute } = transition;
    const isTagged = hasTag(routeTag);
    if (Option.isSome(maybePreviousRoute) && isTagged(maybePreviousRoute.value)) {
        const previousRoute = maybePreviousRoute.value;
        if (isTagged(nextRoute)) {
            return handlers.Stayed({ previousRoute, nextRoute });
        }
        else {
            return handlers.Exited(previousRoute);
        }
    }
    if (isTagged(nextRoute)) {
        return handlers.Entered(nextRoute);
    }
    else {
        return handlers.Unrelated();
    }
};
export function match(transition, routeTag, handlers) {
    if (transition === undefined ||
        routeTag === undefined ||
        handlers === undefined) {
        return match;
    }
    return matchTransition(transition, routeTag, handlers);
}
const matchOrElseTransition = (transition, routeTag, handlers, fallback) => matchTransition(transition, routeTag, {
    Entered: handlers.Entered ?? fallback,
    Exited: handlers.Exited ?? fallback,
    Stayed: handlers.Stayed ?? fallback,
    Unrelated: handlers.Unrelated ?? fallback,
});
export function matchOrElse(transition, routeTag, handlers, fallback) {
    if (transition === undefined ||
        routeTag === undefined ||
        handlers === undefined ||
        fallback === undefined) {
        return matchOrElse;
    }
    return matchOrElseTransition(transition, routeTag, handlers, fallback);
}
