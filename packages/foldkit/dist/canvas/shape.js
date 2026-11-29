import { Schema } from 'effect';
import { taggedStruct } from '../schema/index.js';
/** A 2D point in canvas-local coordinates. */
export const Point = Schema.Struct({ x: Schema.Number, y: Schema.Number });
/** Move the path cursor to a point without drawing. */
export const MoveTo = taggedStruct('MoveTo', {
    x: Schema.Number,
    y: Schema.Number,
});
/** Draw a straight line from the cursor to a point. */
export const LineTo = taggedStruct('LineTo', {
    x: Schema.Number,
    y: Schema.Number,
});
/** Draw a quadratic Bezier curve from the cursor through a control point to an end point. */
export const QuadTo = taggedStruct('QuadTo', {
    cpx: Schema.Number,
    cpy: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
});
/** Draw a cubic Bezier curve from the cursor through two control points to an end point. */
export const BezierTo = taggedStruct('BezierTo', {
    cp1x: Schema.Number,
    cp1y: Schema.Number,
    cp2x: Schema.Number,
    cp2y: Schema.Number,
    x: Schema.Number,
    y: Schema.Number,
});
/** Close the current path by drawing a line back to its starting point. */
export const Close = taggedStruct('Close');
/** A single drawing instruction within a `Path` shape. */
export const PathInstruction = Schema.Union([
    MoveTo,
    LineTo,
    QuadTo,
    BezierTo,
    Close,
]);
/** Stroke cap style: how the ends of an open stroked subpath are rendered. */
export const LineCap = Schema.Literals(['Butt', 'Round', 'Square']);
/** Stroke join style: how two connected stroked segments meet. */
export const LineJoin = Schema.Literals(['Miter', 'Round', 'Bevel']);
/** Horizontal alignment of a `Text` shape relative to its anchor x coordinate. */
export const TextAlign = Schema.Literals([
    'Left',
    'Center',
    'Right',
    'Start',
    'End',
]);
/** Vertical alignment of a `Text` shape relative to its anchor y coordinate. */
export const TextBaseline = Schema.Literals([
    'Top',
    'Middle',
    'Bottom',
    'Alphabetic',
    'Hanging',
    'Ideographic',
]);
/** An axis-aligned rectangle. */
export const Rect = taggedStruct('Rect', {
    x: Schema.Number,
    y: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
    fill: Schema.optional(Schema.String),
    stroke: Schema.optional(Schema.String),
    lineWidth: Schema.optional(Schema.Number),
});
/** A filled or stroked circle. */
export const Circle = taggedStruct('Circle', {
    x: Schema.Number,
    y: Schema.Number,
    radius: Schema.Number,
    fill: Schema.optional(Schema.String),
    stroke: Schema.optional(Schema.String),
    lineWidth: Schema.optional(Schema.Number),
});
/** A path built from a sequence of `PathInstruction`s. */
export const Path = taggedStruct('Path', {
    instructions: Schema.Array(PathInstruction),
    fill: Schema.optional(Schema.String),
    stroke: Schema.optional(Schema.String),
    lineWidth: Schema.optional(Schema.Number),
    lineCap: Schema.optional(LineCap),
    lineJoin: Schema.optional(LineJoin),
});
/** A single line of text drawn with a font, fill, and optional stroke. */
export const Text = taggedStruct('Text', {
    x: Schema.Number,
    y: Schema.Number,
    content: Schema.String,
    font: Schema.optional(Schema.String),
    fill: Schema.optional(Schema.String),
    stroke: Schema.optional(Schema.String),
    lineWidth: Schema.optional(Schema.Number),
    align: Schema.optional(TextAlign),
    baseline: Schema.optional(TextBaseline),
});
/**
 * Lazy reference to the full `Shape` union. Used inside `Group`'s `shapes`
 * field so the schema can describe its own children without a forward
 * declaration cycle.
 */
const Shape = Schema.suspend(() => Schema.Union([Rect, Circle, Path, Text, Group]));
/** Construct a `Group` shape that wraps its children in a transformed scope. */
export const Group = taggedStruct('Group', {
    shapes: Schema.Array(Shape),
    translate: Schema.optional(Point),
    rotate: Schema.optional(Schema.Number),
    scale: Schema.optional(Point),
    opacity: Schema.optional(Schema.Number),
});
