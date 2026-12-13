import type { MarkdownRenderer } from 'vitepress';

/**
 * Renders ```mermaid blocks as `<MermaidDiagram>` (theme/MermaidDiagram.vue),
 * which draws them in the browser. The source is URI-encoded, so it survives
 * as a plain attribute.
 */
export function mermaidFence(md: MarkdownRenderer): void {
  const fence = md.renderer.rules.fence;

  md.renderer.rules.fence = (tokens, index, options, env, self) => {
    const token = tokens[index];
    if (token?.info.trim() === 'mermaid') {
      return `<MermaidDiagram graph="${encodeURIComponent(token.content)}" />`;
    }

    return fence
      ? fence(tokens, index, options, env, self)
      : self.renderToken(tokens, index, options);
  };
}
