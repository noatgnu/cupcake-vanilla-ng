export const SDRF_ANNOTATION_TOOL_PREFERENCE = 'cupcake.sdrfExport.includeAnnotationTool';

export function loadIncludeAnnotationTool(): boolean {
  try {
    return localStorage.getItem(SDRF_ANNOTATION_TOOL_PREFERENCE) === 'true';
  } catch {
    return false;
  }
}

export function saveIncludeAnnotationTool(include: boolean): void {
  try {
    localStorage.setItem(SDRF_ANNOTATION_TOOL_PREFERENCE, String(include));
  } catch {
    return;
  }
}
