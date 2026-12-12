import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { normalizeMarkdown } from "../../utils/normalizeMarkdown";

// Render prose only, independently of the BI workspace block renderers.
export default function YraMarkdown({ children }) {
  return (
    <div className="yra-markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={["img"]}
        components={{ table: ({ node, ...props }) => (
          <div className="yra-table-scroll" tabIndex={0} role="region" aria-label="Tableau défilant">
            <table {...props} className="yra-data-table" />
          </div>
        ) }}>
        {normalizeMarkdown(children)}
      </ReactMarkdown>
    </div>
  );
}
