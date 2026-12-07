import MarkdownIt from 'markdown-it';
import { createMathjaxInstance, mathjax } from '@mdit/plugin-mathjax';

const mathjaxSvgDynamicFiles = import.meta.glob('/node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/*.js');

// MathJax's default SVG font loader uses package specifiers that browsers cannot
// resolve after Vite builds, so route those requests to Vite-bundled local chunks.
const configureMathjaxFontLoader = (font) => {
  const loadDynamicFile = font.loadDynamicFile.bind(font);

  font.loadDynamicFile = (dynamic) => {
    const fileName = `${dynamic.file.replace(/\.js$/, '')}.js`;
    const loader = mathjaxSvgDynamicFiles[`/node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/${fileName}`];
    if (!loader) return loadDynamicFile(dynamic);

    dynamic.failed = false;
    if (!dynamic.promise) {
      dynamic.promise = loader().catch((err) => {
        dynamic.failed = true;
        console.warn(err);
      });
    }

    return dynamic.promise.then(() => dynamic.setup(font));
  };
};

export const createMarkdownRenderer = async ({ markdownItOptions, imageSrcResolver, mermaid = false } = {}) => {
  const mathjaxInstance = await createMathjaxInstance({
    output: 'svg',
    delimiters: 'all'
  });
  configureMathjaxFontLoader(mathjaxInstance.documentOptions.OutputJax.font);

  const md = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: true,
    ...markdownItOptions
  }).use(mathjax, mathjaxInstance);

  if (mermaid) {
    const defaultFenceRender = md.renderer.rules.fence;
    md.renderer.rules.fence = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      if (token.info.trim().split(/\s+/)[0] === 'mermaid') {
        return `<pre class="mermaid">${md.utils.escapeHtml(token.content)}</pre>`;
      }
      return defaultFenceRender(tokens, idx, options, env, self);
    };
  }

  const defaultLinkOpenRender = md.renderer.rules.link_open || function (tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options);
  };

  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    // Origin (scheme+host+port) differs: `https://x.com` -> new tab, `../a.md` -> this tab.
    const url = new URL(token.attrGet('href'), location.href);
    if (url.origin !== location.origin) {
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noopener noreferrer');
    }
    return defaultLinkOpenRender(tokens, idx, options, env, self);
  };

  if (imageSrcResolver) {
    const defaultImageRender = md.renderer.rules.image || function (tokens, idx, options, env, self) {
      return self.renderToken(tokens, idx, options);
    };

    md.renderer.rules.image = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      const srcIndex = token.attrIndex('src');
      if (srcIndex !== -1) {
        token.attrs[srcIndex][1] = imageSrcResolver(token.attrs[srcIndex][1]);
      }
      return defaultImageRender(tokens, idx, options, env, self);
    };
  }

  let renderChain = Promise.resolve();

  return {
    render: (source) => {
      const input = String(source ?? '');

      renderChain = renderChain.catch(() => {}).then(async () => {
        const doRenderWithRetry = async (attempts = 0) => {
          if (attempts > 5) throw new Error('MathJax render failed: retry limit exceeded');
          mathjaxInstance.reset();
          try {
            const html = md.render(input);
            const style = await mathjaxInstance.outputStyle();
            return style ? `<style>${style}</style>${html}` : html;
          } catch (err) {
            if (err && err.retry instanceof Promise) {
              await err.retry;
              return doRenderWithRetry(attempts + 1);
            }
            throw err;
          }
        };

        return doRenderWithRetry();
      });

      return renderChain;
    }
  };
};

let chatMarkdownRendererPromise;
export const getChatMarkdownRenderer = () => {
  chatMarkdownRendererPromise ||= createMarkdownRenderer({
    markdownItOptions: { breaks: true }
  });
  return chatMarkdownRendererPromise;
};
