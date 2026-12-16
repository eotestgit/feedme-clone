# 변환이 10초 제한을 넘겨도 끝나지 않을 수 있다

**Symptom**: DNS 응답이 느린 도메인이나 defuddle이 별도 API를 부르는 사이트(YouTube, X, Reddit, Bilibili, C2 Wiki)는 10초가 지나도 loading이 이어질 수 있다.

**Observed evidence**: `fetchHtml`에 `timeoutMs: 100`과 1.5초 걸리는 `lookup`을 넣으면 1초 뒤에도 끝나지 않는다(vitest, Node 26). defuddle 쪽은 코드로만 확인했다. `node_modules/defuddle/dist/extractors/youtube.js`는 클라이언트 3종을 각각 4초 제한으로 차례로 시도하고, `x-oembed.js`는 게시물 주소를 `publish.twitter.com`과 `api.fxtwitter.com`으로 보낸다.

**Suspected cause**: `lib/safe-fetch.ts`의 `assertPublicHost`가 `AbortSignal`과 연결되어 있지 않다. `lib/convert.ts`는 defuddle의 `useAsync` 기본값(`true`)을 그대로 써서, 추출기의 요청이 `safe-fetch`의 시간·크기 제한과 주소 검사를 거치지 않는다.

**What was tried**: 우회책은 적용하지 않았다. 평소 사용에서는 재현되지 않았고, YouTube 변환은 2.2초에 끝나며 자막까지 추출됐다.

**Proposed next step**: `lookup`을 `signal`과 경쟁시켜 제한 시간이 지나면 `failed`로 처리한다. defuddle은 `useAsync: false`로 끄면 YouTube 자막 등을 잃으므로, 끌지 아니면 제한을 적용한 `fetch`를 넘길지 사용자에게 먼저 확인한다.
