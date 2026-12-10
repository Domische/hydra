import { BaseBoxShapeUtil, HTMLContainer, T } from "tldraw";
import type { TLBaseBoxShape, TLShape } from "tldraw";
import { TaskListWidgetView } from "./TaskListWidgetView";
import { TimerWidgetView } from "./TimerWidgetView";
import { BoardLinkView, WidgetRefView } from "./WidgetViews";
import { WidgetBody } from "./WidgetBody";
import "./widgets.css";

declare module "@tldraw/tlschema" {
  export interface TLGlobalShapePropsMap {
    "hydra-timer": { w: number; h: number; widgetId: string };
    "hydra-tasklist": { w: number; h: number; widgetId: string };
    "hydra-widget-ref": { w: number; h: number; widgetId: string };
    "hydra-board-link": { w: number; h: number; boardId: string; title: string };
  }
}

export type TimerShape = TLShape<"hydra-timer">;
export type TaskListShape = TLShape<"hydra-tasklist">;
export type WidgetRefShape = TLShape<"hydra-widget-ref">;
export type BoardLinkShape = TLShape<"hydra-board-link">;

const widgetProps = {
  w: T.number,
  h: T.number,
  widgetId: T.string,
};

/** Общая основа: изменение размера и контур выделения для всех виджетов. */
abstract class HydraBoxShapeUtil<
  Shape extends TLBaseBoxShape
> extends BaseBoxShapeUtil<Shape> {
  override canResize() {
    return true;
  }

  override getIndicatorPath(shape: Shape) {
    const path = new Path2D();
    path.rect(0, 0, shape.props.w, shape.props.h);

    return path;
  }
}

export class TimerShapeUtil extends HydraBoxShapeUtil<TimerShape> {
  static override type = "hydra-timer" as const;

  static override props = widgetProps;

  override getDefaultProps(): TimerShape["props"] {
    return { w: 320, h: 210, widgetId: "" };
  }

  override component(shape: TimerShape) {
    return (
      <WidgetBody shapeId={shape.id}>
        <TimerWidgetView widgetId={shape.props.widgetId} />
      </WidgetBody>
    );
  }
}

export class TaskListShapeUtil extends HydraBoxShapeUtil<TaskListShape> {
  static override type = "hydra-tasklist" as const;

  static override props = widgetProps;

  override getDefaultProps(): TaskListShape["props"] {
    return { w: 320, h: 280, widgetId: "" };
  }

  override component(shape: TaskListShape) {
    return (
      <WidgetBody shapeId={shape.id}>
        <TaskListWidgetView widgetId={shape.props.widgetId} />
      </WidgetBody>
    );
  }
}

export class WidgetRefShapeUtil extends HydraBoxShapeUtil<WidgetRefShape> {
  static override type = "hydra-widget-ref" as const;

  static override props = widgetProps;

  override getDefaultProps(): WidgetRefShape["props"] {
    return { w: 320, h: 260, widgetId: "" };
  }

  override component(shape: WidgetRefShape) {
    return (
      <WidgetBody shapeId={shape.id}>
        <WidgetRefView widgetId={shape.props.widgetId} />
      </WidgetBody>
    );
  }
}

export class BoardLinkShapeUtil extends HydraBoxShapeUtil<BoardLinkShape> {
  static override type = "hydra-board-link" as const;

  static override props = {
    w: T.number,
    h: T.number,
    boardId: T.string,
    title: T.string,
  };

  override getDefaultProps(): BoardLinkShape["props"] {
    return { w: 260, h: 92, boardId: "", title: "" };
  }

  override component(shape: BoardLinkShape) {
    return (
      <HTMLContainer style={{ pointerEvents: "all" }}>
        <BoardLinkView
          shapeId={shape.id}
          boardId={shape.props.boardId}
        />
      </HTMLContainer>
    );
  }
}

export const hydraShapeUtils = [
  TimerShapeUtil,
  TaskListShapeUtil,
  WidgetRefShapeUtil,
  BoardLinkShapeUtil,
];
