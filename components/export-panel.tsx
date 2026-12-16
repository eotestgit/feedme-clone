"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CopyIcon, DownloadIcon, ArrowUpRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { composeWithPrompt, downloadFilename } from "@/lib/export";

const PRESETS = ["요약해줘", "한국어로 번역해줘", "쉽게 설명해줘"] as const;
const CUSTOM = "custom";

const SERVICES = [
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Claude", url: "https://claude.ai/new" },
] as const;

type Props = {
  /** `# 제목` + `저자 · 원문 URL` + 본문으로 만든 내보내기용 Markdown. */
  exportMarkdown: string;
  title: string;
  domain: string;
};

export function ExportPanel({ exportMarkdown, title, domain }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [custom, setCustom] = useState("");

  const prompt = selected === CUSTOM ? custom.trim() : (selected ?? "");
  const payload = composeWithPrompt(prompt, exportMarkdown);

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(payload);
      return true;
    } catch {
      toast.error("복사하지 못했습니다", {
        description: "브라우저에서 클립보드 접근을 허용했는지 확인해 주세요.",
      });
      return false;
    }
  }

  const subtitle = prompt ? `“${prompt}” 프롬프트를 앞에 붙였습니다.` : "Markdown 본문만 복사했습니다.";

  async function copy() {
    if (await copyToClipboard()) toast.success("클립보드에 복사했습니다", { description: subtitle });
  }

  async function openIn(service: (typeof SERVICES)[number]) {
    if (!(await copyToClipboard())) return;
    window.open(service.url, "_blank", "noopener,noreferrer");
    toast.success(`복사했습니다. 새 탭의 ${service.name} 채팅창에 붙여넣으세요`, {
      description: prompt ? `“${prompt}” + Markdown 본문` : "Markdown 본문 (프롬프트 없음)",
    });
  }

  function download() {
    const filename = downloadFilename(title, domain);
    const url = URL.createObjectURL(new Blob([exportMarkdown], { type: "text/markdown;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("파일을 저장했습니다", { description: filename });
  }

  return (
    <section
      aria-label="내보내기"
      className="flex flex-col gap-3 border-b bg-muted/55 px-4 py-4 sm:px-5"
    >
      <div id="prompt-label" className="text-[13px] font-medium text-muted-foreground">
        프롬프트 앞에 붙이기 (선택)
      </div>
      <ToggleGroup
        aria-labelledby="prompt-label"
        variant="outline"
        spacing={1.5}
        className="flex-wrap"
        value={selected ? [selected] : []}
        onValueChange={(value) => setSelected(value[0] ?? null)}
      >
        {[...PRESETS, CUSTOM].map((item) => (
          <ToggleGroupItem
            key={item}
            value={item}
            size="sm"
            className="rounded-full px-3 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground"
          >
            {item === CUSTOM ? "직접 입력" : item}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {selected === CUSTOM && (
        <Input
          autoFocus
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="예: 핵심 주장 3가지를 표로 정리해줘"
          aria-label="직접 입력 프롬프트"
        />
      )}
      <div className="flex flex-wrap gap-2 max-sm:[&>button]:flex-[1_1_calc(50%-0.25rem)]">
        <Button type="button" variant="outline" onClick={copy}>
          <CopyIcon data-icon="inline-start" />
          복사하기
        </Button>
        <Button type="button" variant="outline" onClick={download}>
          <DownloadIcon data-icon="inline-start" />
          .md 다운로드
        </Button>
        <span className="hidden flex-1 sm:block" />
        {SERVICES.map((service) => (
          <Button key={service.name} type="button" onClick={() => openIn(service)}>
            {service.name}로 열기
            <ArrowUpRightIcon data-icon="inline-end" />
          </Button>
        ))}
      </div>
    </section>
  );
}
