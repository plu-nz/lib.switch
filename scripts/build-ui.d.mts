export function buildUi(): Promise<Record<string, { contentType: string; body: string | Buffer }>>;
export function renderUiModule(): Promise<string>;
export function uiIsFresh(): Promise<boolean>;
