/**
 * Свои иконки для инструментов. tldraw рисует иконку как маску, поэтому
 * достаточно контура одного цвета: цвет берётся из темы.
 */
const svgIcon = (body: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
  )}`;

export const HYDRA_ICONS: Record<string, string> = {
  "hydra-timer": svgIcon(
    '<circle cx="12" cy="13" r="8"/><path d="M12 9v4.5l2.8 1.7"/><path d="M9 2h6"/>'
  ),
  "hydra-tasklist": svgIcon(
    '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9.5l1.7 1.7L12 8"/><path d="M7 15.5l1.7 1.7L12 14"/><path d="M14.5 10.5h3.5"/><path d="M14.5 16.5h3.5"/>'
  ),
  "hydra-board-link": svgIcon(
    '<rect x="3" y="4" width="9" height="16" rx="2"/><path d="M15 12h6"/><path d="m18 9 3 3-3 3"/>'
  ),
};
