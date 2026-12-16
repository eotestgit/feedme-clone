import { Converter } from "@/components/converter";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-6 px-4 py-4 pb-12 break-keep sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[15px] font-semibold">
          <span className="grid size-6.5 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">
            M↓
          </span>
          Feedme
        </div>
        <ThemeToggle />
      </header>

      <div className="flex flex-col gap-1.5">
        <h1 className="font-heading text-[22px] leading-tight font-semibold tracking-tight sm:text-[26px]">
          웹 페이지를 Markdown으로
        </h1>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          URL을 붙여넣으면 광고와 메뉴를 걷어낸 본문만 Markdown으로 정리해 드립니다. 복사하거나 바로 ChatGPT·Claude로 넘겨보세요.
        </p>
      </div>

      <Converter />
    </main>
  );
}
