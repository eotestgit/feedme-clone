# 결과 헤더에 쓸 수 없는 파비콘과 게시일이 그대로 나온다

**Symptom**: 파비콘을 불러오지 못하면 아이콘 자리가 빈칸으로 남고, 날짜가 아닌 문구가 게시일 자리에 표시된다.

**Observed evidence**: 로컬 dev 서버에서 `https://example.com/`을 변환하면 favicon이 `data:,`로 와서 `naturalWidth`가 0인 이미지가 그려진다. `https://github.com/`은 published가 `© 2026 GitHub, Inc.`로 온다.

**Suspected cause**: `components/converter.tsx`가 favicon 값이 있기만 하면 `img`를 그리고 로드 실패를 처리하지 않는다. `formatPublished`는 날짜로 해석하지 못한 값을 그대로 돌려준다.

**What was tried**: 우회책은 적용하지 않았다. 본문과 내보내기에는 영향이 없다.

**Proposed next step**: `img`의 `onError`에서 도메인 첫 글자 표시로 바꾸고, 날짜로 해석할 수 없는 게시일은 생략한다. spec은 값이 없는 항목을 생략하도록 정하고 있다.
