import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import type {
  ForceGraphMethods,
  LinkObject,
  NodeObject,
} from "react-force-graph-2d";
import "./ForceGraphView.css";

export interface GraphNode {
  id: string;
  kind: "board" | "widget";
  label: string;
  /** `boardId` или `widgetId`. */
  refId: string;
  meta?: string;
}

export interface GraphLink {
  id: string;
  source: string;
  target: string;
  /** `link` — связь досок, `widget` — виджет стоит на доске. */
  kind: "link" | "widget";
  label?: string;
}

type FgNode = NodeObject<GraphNode>;
type FgLink = LinkObject<FgNode, GraphLink>;

const NODE_HEIGHT = 30;
const NODE_PADDING = 26;
const MAX_NODE_WIDTH = 200;
const NODE_FONT = 12;
const NODE_FONT_WEIGHT = 600;
const FONT_FAMILY = "Inter, system-ui, sans-serif";

/** Зазор между прямоугольниками при расчёте раскладки. */
const NODE_GAP = 22;
const LINK_GAP = 55;
const REPULSION = 220;
const GRAVITY = 0.006;
const LAYOUT_STEPS = 420;
const SEPARATION_PASSES = 200;
/** Сколько проходов раздвигания делать за один тик живой симуляции. */
const COLLISION_PASSES = 6;
/** Сколько тиков считает физика после старта или смены данных. */
const SIMULATION_TICKS = 300;
const FIT_DURATION = 260;
const MAX_ZOOM = 1.15;
const MIN_ZOOM = 0.15;
const FIT_PADDING = 40;

const COLORS = {
  board: "#A16BFF",
  boardFill: "rgba(161, 107, 255, 0.18)",
  widget: "#20C76B",
  widgetFill: "rgba(32, 199, 107, 0.16)",
  text: "#F1EFFF",
};

const nodeColor = (node: GraphNode) =>
  node.kind === "board" ? COLORS.board : COLORS.widget;

const nodeFill = (node: GraphNode) =>
  node.kind === "board" ? COLORS.boardFill : COLORS.widgetFill;

let measureCanvas: CanvasRenderingContext2D | null | undefined;

/** Ширина подписи в мировых координатах: та же, что у нарисованного узла. */
function labelWidth(label: string) {
  if (measureCanvas === undefined) {
    measureCanvas =
      typeof document === "undefined"
        ? null
        : document.createElement("canvas").getContext("2d");
  }

  if (!measureCanvas) return label.length * 6.5;

  measureCanvas.font = `${NODE_FONT_WEIGHT} ${NODE_FONT}px ${FONT_FAMILY}`;

  return measureCanvas.measureText(label).width;
}

function nodeSize(node: GraphNode) {
  return {
    width: Math.min(MAX_NODE_WIDTH, labelWidth(node.label) + NODE_PADDING),
    height: NODE_HEIGHT,
  };
}

/** Размер узла графа: у данных раскладки он уже посчитан. */
function liveNodeSize(node: FgNode) {
  if (typeof node.__w === "number" && typeof node.__h === "number") {
    return { width: node.__w, height: node.__h };
  }

  return nodeSize(node);
}

interface PositionedNode {
  x?: number;
  y?: number;
}

interface PlacedNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Раздвигает прямоугольники, которые наехали друг на друга.
 * Пары разъезжаются по оси с меньшим перекрытием.
 */
function separateNodes<T extends PositionedNode>(
  list: T[],
  sizeOf: (item: T) => { width: number; height: number },
  passes: number,
  strength = 1
) {
  for (let pass = 0; pass < passes; pass += 1) {
    let moved = false;

    for (let i = 0; i < list.length; i += 1) {
      const a = list[i];
      const aSize = sizeOf(a);

      for (let j = i + 1; j < list.length; j += 1) {
        const b = list[j];
        const bSize = sizeOf(b);
        const ax = a.x ?? 0;
        const ay = a.y ?? 0;
        const bx = b.x ?? 0;
        const by = b.y ?? 0;
        const dx = bx - ax;
        const dy = by - ay;
        const overlapX =
          (aSize.width + bSize.width) / 2 + NODE_GAP - Math.abs(dx);
        const overlapY =
          (aSize.height + bSize.height) / 2 + NODE_GAP - Math.abs(dy);

        if (overlapX <= 0 || overlapY <= 0) continue;

        moved = true;

        if (overlapX < overlapY) {
          const shift = (overlapX / 2) * strength * (dx < 0 ? -1 : 1);

          a.x = ax - shift;
          b.x = bx + shift;
        } else {
          const shift = (overlapY / 2) * strength * (dy < 0 ? -1 : 1);

          a.y = ay - shift;
          b.y = by + shift;
        }
      }
    }

    if (!moved) break;
  }
}

/**
 * Стартовая раскладка: начальные круги, затем пружины, отталкивание
 * и раздвигание прямоугольников. Нужна только для того, чтобы физика
 * стартовала без наложений; дальше узлы двигает расчёт сил d3.
 */
function computeLayout(
  nodes: GraphNode[],
  links: GraphLink[]
): Map<string, { x: number; y: number }> {
  const placed: PlacedNode[] = nodes.map((node) => ({
    id: node.id,
    x: 0,
    y: 0,
    ...nodeSize(node),
  }));
  const byId = new Map(placed.map((item) => [item.id, item]));

  const placeOnCircle = (list: GraphNode[], radius: number, shift = 0) => {
    list.forEach((node, index) => {
      const item = byId.get(node.id);

      if (!item) return;

      const angle = (2 * Math.PI * index) / list.length - Math.PI / 2 + shift;

      item.x = Math.cos(angle) * radius;
      item.y = Math.sin(angle) * radius;
    });
  };

  const boards = nodes.filter((node) => node.kind === "board");
  const widgets = nodes.filter((node) => node.kind === "widget");

  placeOnCircle(boards, boards.length > 0 ? 180 + boards.length * 45 : 0);
  placeOnCircle(
    widgets,
    widgets.length <= 1 ? 0 : 120 + widgets.length * 35,
    Math.PI / Math.max(1, widgets.length)
  );

  for (let step = 0; step < LAYOUT_STEPS; step += 1) {
    const cooling = 1 - step / LAYOUT_STEPS;

    // Отталкивание: не даёт узлам сбиться в кучу.
    for (let i = 0; i < placed.length; i += 1) {
      const a = placed[i];

      for (let j = i + 1; j < placed.length; j += 1) {
        const b = placed[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const push = Math.min(4, REPULSION / dist) * 0.5 * cooling;
        const ux = (dx / dist) * push;
        const uy = (dy / dist) * push;

        a.x -= ux;
        a.y -= uy;
        b.x += ux;
        b.y += uy;
      }
    }

    // Пружины связей.
    for (const link of links) {
      const a = byId.get(link.source);
      const b = byId.get(link.target);

      if (!a || !b) continue;

      const rest = (a.width + b.width) / 2 + LINK_GAP;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const pull = ((dist - rest) / dist) * 0.12 * cooling;
      const ux = dx * pull;
      const uy = dy * pull;

      a.x += ux;
      a.y += uy;
      b.x -= ux;
      b.y -= uy;
    }

    // Тяга к центру: граф остаётся компактным.
    for (const item of placed) {
      item.x -= item.x * GRAVITY * cooling;
      item.y -= item.y * GRAVITY * cooling;
    }

    separateNodes(placed, (item) => item, 1);
  }

  separateNodes(placed, (item) => item, SEPARATION_PASSES);

  return new Map(placed.map((item) => [item.id, { x: item.x, y: item.y }]));
}

function boundsOf(nodes: FgNode[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const { width, height } = liveNodeSize(node);
    const x = node.x ?? 0;
    const y = node.y ?? 0;

    minX = Math.min(minX, x - width / 2);
    minY = Math.min(minY, y - height / 2);
    maxX = Math.max(maxX, x + width / 2);
    maxY = Math.max(maxY, y + height / 2);
  }

  return { minX, minY, maxX, maxY };
}

function viewForBounds(
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  width: number,
  height: number
) {
  const boundsWidth = Math.max(1, bounds.maxX - bounds.minX);
  const boundsHeight = Math.max(1, bounds.maxY - bounds.minY);
  const zoom = Math.min(
    MAX_ZOOM,
    Math.max(
      MIN_ZOOM,
      Math.min(
        (width - FIT_PADDING * 2) / boundsWidth,
        (height - FIT_PADDING * 2) / boundsHeight
      )
    )
  );

  return {
    zoom,
    centerX: (bounds.minX + bounds.maxX) / 2,
    centerY: (bounds.minY + bounds.maxY) / 2,
  };
}

/**
 * Сила столкновения для d3: учитывает реальные размеры прямоугольников,
 * а не радиусы, поэтому широкие подписи тоже не перекрываются.
 */
function createCollisionForce() {
  let nodes: FgNode[] = [];

  const force = () => {
    separateNodes(nodes, liveNodeSize, COLLISION_PASSES);
  };

  force.initialize = (next: FgNode[]) => {
    nodes = next;
  };

  return force;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  limit: number
): string {
  if (ctx.measureText(text).width <= limit) return text;

  let result = text;

  while (result.length > 1 && ctx.measureText(`${result}…`).width > limit) {
    result = result.slice(0, -1);
  }

  return `${result}…`;
}

function drawNode(
  node: FgNode,
  ctx: CanvasRenderingContext2D,
  isLightTheme: boolean
) {
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  const { width, height } = liveNodeSize(node);

  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, 9);
  ctx.fillStyle = nodeFill(node);
  ctx.fill();
  ctx.strokeStyle = nodeColor(node);
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.font = `${NODE_FONT_WEIGHT} ${NODE_FONT}px ${FONT_FAMILY}`;
  ctx.fillStyle = isLightTheme ? "#30264A" : "#F1EFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fitText(ctx, node.label, width - NODE_PADDING * 0.6), x, y);
}

const drawNodePointerArea = (
  node: FgNode,
  color: string,
  ctx: CanvasRenderingContext2D
) => {
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  const { width, height } = liveNodeSize(node);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, 9);
  ctx.fill();
};

interface ForceGraphViewProps {
  nodes: GraphNode[];
  links: GraphLink[];
  onOpenBoard: (boardId: string) => void;
}

/**
 * Граф на canvas: раскладку двигает расчёт сил d3, а сила столкновения
 * и покадровое раздвигание не дают прямоугольникам наезжать друг на друга.
 */
export function ForceGraphView({
  nodes,
  links,
  onOpenBoard,
}: ForceGraphViewProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<ForceGraphMethods<FgNode, FgLink> | undefined>(
    undefined
  );
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isLightTheme, setIsLightTheme] = useState(
  () => document.documentElement.getAttribute("data-theme") === "light"
);

useEffect(() => {
  const observer = new MutationObserver(() => {
    setIsLightTheme(
      document.documentElement.getAttribute("data-theme") === "light"
    );
  });

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  return () => observer.disconnect();
}, []);
  const collisionForce = useMemo(() => createCollisionForce(), []);
  const needsFitRef = useRef(true);

  useEffect(() => {
    const element = wrapRef.current;

    if (!element) return;

    const measure = () => {
      const rect = element.getBoundingClientRect();

      setSize({
        width: Math.max(1, Math.floor(rect.width)),
        height: Math.max(1, Math.floor(rect.height)),
      });
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const positions = useMemo(
    () => computeLayout(nodes, links),
    [nodes, links]
  );

  // force-graph дописывает узлам координаты, поэтому данные ему нужны копией.
  const data = useMemo<{ nodes: FgNode[]; links: FgLink[] }>(
    () => ({
      nodes: nodes.map((node) => {
        const position = positions.get(node.id) ?? { x: 0, y: 0 };
        const { width, height } = nodeSize(node);

        return {
          ...node,
          ...position,
          __w: width,
          __h: height,
        };
      }),
      links: links.map((link) => ({ ...link })),
    }),
    [nodes, links, positions]
  );

  // Сила столкновения подключается до первого тика после reheat, поэтому
  // результат больше не зависит от того, как быстро прошли кадры.
  useEffect(() => {
    const graph = graphRef.current;

    if (!graph) return;

    graph.d3Force("collision", collisionForce);

    const linkForce = graph.d3Force("link");

    if (linkForce) {
      linkForce.distance((link: FgLink) => {
        const source = link.source as FgNode;
        const target = link.target as FgNode;

        if (
          !source ||
          !target ||
          typeof source !== "object" ||
          typeof target !== "object"
        ) {
          return LINK_GAP;
        }

        return (
          (liveNodeSize(source).width + liveNodeSize(target).width) / 2 +
          LINK_GAP
        );
      });
    }

    graph.d3ReheatSimulation();
  }, [collisionForce]);

  // Стартовые координаты уже раздвинуты, поэтому сразу показываем весь граф.
  useEffect(() => {
    const graph = graphRef.current;

    if (!graph || size.width <= 1 || size.height <= 1) return;

    const currentBounds = boundsOf(data.nodes);

    if (!Number.isFinite(currentBounds.minX)) return;

    const view = viewForBounds(currentBounds, size.width, size.height);

    graph.zoom(view.zoom, 0);
    graph.centerAt(view.centerX, view.centerY, 0);
    needsFitRef.current = true;
  }, [data, size.width, size.height]);

  const handleEngineStop = () => {
    const graph = graphRef.current;

    if (!graph) return;

    // Финальная раздвижка выполняется до отрисовки этого кадра и
    // гарантирует, что в остановленном графе перекрытий не останется.
    separateNodes(data.nodes, liveNodeSize, SEPARATION_PASSES);

    if (!needsFitRef.current || size.width <= 1 || size.height <= 1) {
      return;
    }

    const liveBounds = boundsOf(data.nodes);

    if (!Number.isFinite(liveBounds.minX)) return;

    needsFitRef.current = false;

    const view = viewForBounds(liveBounds, size.width, size.height);

    graph.zoom(view.zoom, FIT_DURATION);
    graph.centerAt(view.centerX, view.centerY, FIT_DURATION);
  };

  return (
    <div ref={wrapRef} className="force-graph">
      {size.width > 0 && (
        <ForceGraph2D<GraphNode, GraphLink>
          ref={graphRef}
          graphData={data}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0, 0, 0, 0)"
          cooldownTicks={SIMULATION_TICKS}
          cooldownTime={Number.POSITIVE_INFINITY}
          onEngineTick={() =>
            separateNodes(data.nodes, liveNodeSize, COLLISION_PASSES)
          }
          onEngineStop={handleEngineStop}
          nodeLabel={(node) =>
            node.meta ? `${node.label} · ${node.meta}` : node.label
          }
          nodeCanvasObject={(node, ctx) => drawNode(node, ctx, isLightTheme)}
          nodePointerAreaPaint={drawNodePointerArea}
          linkColor={(link) =>
            link.kind === "link"
              ? "rgba(161, 107, 255, 0.85)"
              : "rgba(32, 199, 107, 0.75)"
          }
          linkWidth={(link) => (link.kind === "link" ? 1.8 : 1.3)}
          linkLineDash={(link) => (link.kind === "widget" ? [5, 4] : null)}
          linkLabel={(link) => link.label ?? ""}
          onNodeClick={(node) => {
            if (node.kind === "board") onOpenBoard(node.refId);
          }}
        />
      )}
    </div>
  );
}
