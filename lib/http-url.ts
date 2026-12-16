/** http·https URL만 돌려준다. 그 밖의 값은 null. 클라이언트와 서버가 함께 쓴다. */
export function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
