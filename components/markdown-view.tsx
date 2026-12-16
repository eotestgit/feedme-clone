import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * 읽기용 Markdown 렌더러. 원시 HTML은 렌더링하지 않고(rehype-raw 없음),
 * javascript: 같은 위험한 URL은 react-markdown의 기본 urlTransform이 걸러낸다.
 */
export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="px-5 pt-2 pb-7 text-[15px] leading-7 wrap-break-word sm:px-5 [&_blockquote]:my-4 [&_blockquote]:border-l-[3px] [&_blockquote]:border-border [&_blockquote]:py-0.5 [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_code]:rounded-sm [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_h1]:mt-7 [&_h1]:mb-2.5 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mt-7 [&_h2]:mb-2.5 [&_h2]:text-[19px] [&_h2]:leading-snug [&_h2]:font-semibold [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_hr]:my-6 [&_img]:my-4 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-3 [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:bg-muted [&_pre]:p-4 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-4 [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, title, children }) => (
            <a
              href={href}
              title={title}
              // 각주처럼 페이지 안을 가리키는 링크는 같은 탭에서 이동한다.
              {...(!href?.startsWith("#") && { target: "_blank", rel: "noopener noreferrer" })}
              className="underline decoration-ring underline-offset-4"
            >
              {children}
            </a>
          ),
          img: ({ src, alt, title }) => (
            // 외부 이미지는 크기를 알 수 없어 next/image 대신 일반 img를 쓴다.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={typeof src === "string" ? src : undefined} title={title} alt={alt ?? ""} loading="lazy" referrerPolicy="no-referrer" />
          ),
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
