// Imported on demand so neither copy of the CV weighs down the main bundle.
export async function getCvMarkdown() {
  return (await import("../../cv/cv.md?raw")).default;
}

export async function getCvHtml() {
  return (await import("../../cv/cv.md?html")).default;
}
