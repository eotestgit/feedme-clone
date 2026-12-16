"use client";

import { CircleAlertIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function SavedError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-4 px-4 py-4 pb-12 break-keep sm:px-6">
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>저장한 글을 불러오지 못했습니다</AlertTitle>
        <AlertDescription>잠시 뒤 다시 시도해 주세요.</AlertDescription>
      </Alert>
      <div>
        <Button type="button" variant="outline" size="sm" onClick={reset}>
          다시 시도
        </Button>
      </div>
    </main>
  );
}
