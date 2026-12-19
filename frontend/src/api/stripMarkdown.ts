export function stripMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s+.*/gm, '')       // remove headers
    .replace(/\*\*(.+?)\*\*/g, '$1')      // bold
    .replace(/\*(.+?)\*/g, '$1')          // italic
    .replace(/^[-*]\s+/gm, '')            // bullet points
    .replace(/\n{3,}/g, '\n\n')           // excess blank lines
    .trim()
}
